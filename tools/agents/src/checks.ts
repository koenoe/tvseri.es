import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BASE } from './base.ts';
import type { Context } from './context.ts';
import {
  FAILURES_NAME_ENV,
  failuresDir,
  runFolderName,
} from './e2eFailures.ts';
import { duration } from './format.ts';
import { type OnChild, runCommand, withHeavySlot } from './heavy.ts';

type Step = Readonly<{
  argv: readonly string[];
  env?: NodeJS.ProcessEnv;
  /** an `agents:e2e` run: the summary names where its failures were kept */
  keepsFailures?: boolean;
  name: string;
}>;

/**
 * Steps that don't depend on each other and are light enough to share the
 * slot, run at once; the next phase starts once all pass.
 */
type Phase = readonly Step[];

/** Turbo stays at two parallel tasks: the slot already accounts for a whole job. */
const TURBO_LIMIT = '--concurrency=2';

const LINT: Step = {
  argv: ['pnpm', 'format-and-lint'],
  name: 'format-and-lint',
};

/**
 * The build keeps its own TypeScript pass: turbo's cached check-types misses
 * files outside the web package that its program reads (the root
 * sst-env.d.ts, the extension's manifest.json), and the build catches those.
 */
const WEB_BUILD: Step = {
  argv: ['pnpm', '--filter', '@tvseri.es/web', 'build'],
  name: 'web build',
};

const CHECK_TYPES: Step = {
  argv: ['pnpm', 'check-types', TURBO_LIMIT],
  name: 'check-types',
};
const KNIP: Step = { argv: ['pnpm', 'knip'], name: 'knip' };
const TEST: Step = { argv: ['pnpm', 'test', TURBO_LIMIT], name: 'test' };

/**
 * The app's Core decodes every file under `contract/`, which the web's own
 * tests rewrite: ios.yml runs these after the push (16 Dec: a plan's new
 * name on the server broke them there).
 */
const CORE_TEST: Step = {
  argv: ['swift', 'test', '--package-path', 'apps/ios/Core'],
  name: 'Core tests',
};

/** Drawn as CI's runners draw them (e2e-suite.yml) */
const CLASSIC_SCROLLBARS = { E2E_CLASSIC_SCROLLBARS: '1' };

/**
 * Vitest's default is a worker per core but one, per package: two packages
 * at once beside tsc and knip held 18 forks, and one died (SIGSEGV) with swap
 * near full. Four each in the gate; CI and agents:checks keep the default.
 */
const GATE_TEST: Step = { ...TEST, env: { VITEST_MAX_WORKERS: '4' } };

/**
 * What goes to main (`agents:gate`): the checks, the iOS app's Core tests,
 * the whole Playwright suite,
 * and the placeholder specs again as slow as a macOS runner, where parity
 * races show (e2e/README.md). The suite's `next build` is the checks' web
 * build, with its own TypeScript pass. The slow pass runs after the suite,
 * not beside it: beside a full suite its renderer starved and parity checks
 * failed. `--no-deps` leaves out the admin teardown: it guards the shells
 * the suite measured, and the slow pass measures placeholders only.
 */
export const gatePhases = (): readonly Phase[] => [
  // No build beside the tests here, so they share the first phase
  [LINT, CHECK_TYPES, KNIP, GATE_TEST],
  [CORE_TEST],
  [
    {
      argv: ['pnpm', 'agents:e2e'],
      env: CLASSIC_SCROLLBARS,
      keepsFailures: true,
      name: 'e2e',
    },
  ],
  // The deploy's auth job: the sign-in pages on their own server (port 3101)
  [{ argv: ['pnpm', '--filter', '@tvseri.es/auth', 'e2e'], name: 'auth e2e' }],
  [
    {
      argv: [
        'pnpm',
        'agents:e2e',
        '--',
        '--project=chromium-macos',
        '--no-deps',
        'e2e/placeholders-',
      ],
      env: { ...CLASSIC_SCROLLBARS, E2E_SLOW: '1' },
      keepsFailures: true,
      name: 'e2e slow placeholders',
    },
  ],
];

export const checkPhases = (quick: boolean): readonly Phase[] => {
  if (quick) {
    // One step at a time: a lint failure reports before the tests run.
    const affected = { TURBO_SCM_BASE: BASE };
    return [
      [LINT],
      [
        {
          argv: [
            'pnpm',
            'exec',
            'turbo',
            'run',
            'check-types',
            '//#check-types:infra',
            '--affected',
            TURBO_LIMIT,
          ],
          env: affected,
          name: 'check-types (affected)',
        },
      ],
      [
        {
          argv: [
            'pnpm',
            'exec',
            'turbo',
            'run',
            'test',
            '--affected',
            TURBO_LIMIT,
          ],
          env: affected,
          name: 'test (affected)',
        },
      ],
    ];
  }
  return [
    [LINT, CHECK_TYPES, KNIP],
    // Test and build stay apart: the build's workers beside two test tasks
    // would be more than a slot's share of the machine.
    [TEST],
    [WEB_BUILD],
  ];
};

type StepResult = Readonly<{ code: number; line: string }>;

const runStep = async (
  ctx: Context,
  step: Step,
  slotEnv: NodeJS.ProcessEnv,
  onChild: OnChild,
  alone: boolean,
): Promise<StepResult> => {
  const started = Date.now();
  const header = `\n[checks] ${step.name}: ${step.argv.join(' ')}\n`;
  // A step running beside others keeps its output until it ends, so each
  // step's log reads as one block.
  const chunks: Buffer[] = [];
  if (alone) process.stderr.write(header);
  // Named here so the summary can point at the copy `agents:e2e` makes
  const kept = step.keepsFailures
    ? runFolderName(new Date(), ctx.worktreeName, ctx.branch, step.name)
    : undefined;
  const code = await runCommand(
    step.argv,
    ctx.worktree,
    { ...slotEnv, ...step.env, ...(kept && { [FAILURES_NAME_ENV]: kept }) },
    true,
    onChild,
    alone ? undefined : (chunk) => chunks.push(chunk),
  );
  if (!alone) process.stderr.write(`${header}${Buffer.concat(chunks)}`);
  const took = duration((Date.now() - started) / 1000);
  const keptPath = kept && join(failuresDir(ctx.shared), kept);
  const traces =
    code !== 0 && keptPath && existsSync(keptPath)
      ? `, failures kept in ${keptPath}`
      : '';
  return {
    code,
    line: `${code === 0 ? 'ok  ' : 'FAIL'} ${step.name} (${took}${traces})`,
  };
};

/** Phases in one heavy slot; stops after the first phase with a failure. */
const runPhases = async (
  ctx: Context,
  name: string,
  phases: readonly Phase[],
) => {
  const label = `${name} (${phases.map((phase) => phase.map((s) => s.name).join(' + ')).join(', then ')})`;
  const results: string[] = [];
  const code = await withHeavySlot(ctx, { label }, async (slotEnv, onChild) => {
    const started = Date.now();
    const finish = (exit: number) => {
      results.push(`all (${duration((Date.now() - started) / 1000)})`);
      return exit;
    };
    for (const phase of phases) {
      if (phase.length > 1) {
        process.stderr.write(
          `\n[checks] at once: ${phase.map((s) => s.name).join(', ')}\n`,
        );
      }
      const outcomes = await Promise.all(
        phase.map((step) =>
          runStep(ctx, step, slotEnv, onChild, phase.length === 1),
        ),
      );
      results.push(...outcomes.map((o) => o.line));
      const failed = outcomes.find((o) => o.code !== 0);
      if (failed) return finish(failed.code);
    }
    return finish(0);
  });
  process.stderr.write(
    `\n[checks] ${name} summary for ${ctx.worktreeName}:\n${results.map((r) => `  ${r}`).join('\n')}\n`,
  );
  return code;
};

/** The pre-commit checks in one heavy slot. */
export const checks = (ctx: Context, argv: readonly string[]) => {
  const quick = argv.includes('--quick');
  return runPhases(
    ctx,
    `agents:checks${quick ? ' --quick' : ''}`,
    checkPhases(quick),
  );
};

/** The checks and both e2e passes in one heavy slot (the e2e runs reuse it). */
export const gate = (ctx: Context) =>
  runPhases(ctx, 'agents:gate', gatePhases());
