import { BASE } from './base.ts';
import type { Context } from './context.ts';
import { duration } from './format.ts';
import { type OnChild, runCommand, withHeavySlot } from './heavy.ts';

type Step = Readonly<{
  argv: readonly string[];
  env?: NodeJS.ProcessEnv;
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
 * The web build runs after check-types passed, so its own TypeScript pass
 * (the same tsconfig, about a third of a warm build) is skipped
 * (`SKIP_BUILD_TYPECHECK`, next.config.ts).
 */
const WEB_BUILD: Step = {
  argv: ['pnpm', '--filter', '@tvseri.es/web', 'build'],
  env: { SKIP_BUILD_TYPECHECK: '1' },
  name: 'web build',
};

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
    [
      LINT,
      { argv: ['pnpm', 'check-types', TURBO_LIMIT], name: 'check-types' },
      { argv: ['pnpm', 'knip'], name: 'knip' },
    ],
    // Test and build stay apart: the build's workers beside two test tasks
    // would be more than a slot's share of the machine.
    [{ argv: ['pnpm', 'test', TURBO_LIMIT], name: 'test' }],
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
  const code = await runCommand(
    step.argv,
    ctx.worktree,
    { ...slotEnv, ...step.env },
    true,
    onChild,
    alone ? undefined : (chunk) => chunks.push(chunk),
  );
  if (!alone) process.stderr.write(`${header}${Buffer.concat(chunks)}`);
  const took = duration((Date.now() - started) / 1000);
  return {
    code,
    line: `${code === 0 ? 'ok  ' : 'FAIL'} ${step.name} (${took})`,
  };
};

/** The pre-commit checks in one heavy slot; stops after the first phase with a failure. */
export const checks = async (ctx: Context, argv: readonly string[]) => {
  const quick = argv.includes('--quick');
  const phases = checkPhases(quick);
  const label = `agents:checks${quick ? ' --quick' : ''} (${phases.map((phase) => phase.map((s) => s.name).join(' + ')).join(', then ')})`;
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
    `\n[checks] ${quick ? 'quick ' : ''}summary for ${ctx.worktreeName}:\n${results.map((r) => `  ${r}`).join('\n')}\n`,
  );
  return code;
};
