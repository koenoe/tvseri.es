import type { Context } from './context.ts';
import { STUB_API_OFFSET, STUB_AUTH_OFFSET } from './context.ts';
import { playwrightArgs } from './e2eArgs.ts';
import {
  FAILURES_NAME_ENV,
  failuresDir,
  keepFailures,
  runFolderName,
  webTestResults,
} from './e2eFailures.ts';
import { removeIfUnchanged } from './fsx.ts';
import { runCommand, withHeavySlot } from './heavy.ts';
import { procInfo, tcpListeners } from './proc.ts';
import { claimPortBlock, entryPath, portBlock } from './registry.ts';
import { liveness } from './serve.ts';

/**
 * `agents:e2e [-- <playwright args>]`: the web's Playwright run in a heavy
 * slot, on a port block claimed from the stream's range (E2E_PORT, stub API
 * +1000, auth stub +1100), so parallel runs never share or reuse each
 * other's servers. The claim lasts as long as this process. A run with
 * failures leaves a copy of its test-results in the shared state dir
 * (`e2e-failures/`), so the next run can't clear the traces.
 */
export const e2e = async (ctx: Context, argv: readonly string[]) => {
  const { args, dropped } = playwrightArgs(argv);
  if (dropped) {
    console.error(
      `[e2e] ignoring "${dropped}": the suite is the web's (a bare "${dropped}" would match every spec)`,
    );
  }
  const command = ['pnpm', '--filter', '@tvseri.es/web', 'e2e', ...args];
  return withHeavySlot(
    ctx,
    { label: command.join(' ') },
    async (slotEnv, onChild) => {
      const self = {
        lstart: procInfo(process.pid)?.lstart ?? '',
        pid: process.pid,
      };
      const listening = new Set(tcpListeners().map((l) => l.port));
      const entry = claimPortBlock(
        ctx.shared,
        ctx.range,
        listening,
        liveness(),
        (port) => ({
          branch: ctx.branch,
          claim: self,
          command: command.join(' '),
          mode: 'e2e',
          name: 'e2e',
          port,
          ports: portBlock(port),
          procs: [],
          startedAt: new Date().toISOString(),
          stream: ctx.stream,
          url: `http://localhost:${port}`,
          worktree: ctx.worktree,
          worktreeName: ctx.worktreeName,
        }),
      );
      if (!entry) {
        console.error(
          `No free port block in ${ctx.range.first}–${ctx.range.last}; see \`pnpm agents:ps\`.`,
        );
        return 1;
      }
      const path = entryPath(ctx.shared, entry.port);
      const release = () => removeIfUnchanged(path, entry);
      process.once('exit', release);
      console.error(
        `[e2e] E2E_PORT=${entry.port} (stub API ${entry.port + STUB_API_OFFSET}, auth stub ${entry.port + STUB_AUTH_OFFSET})`,
      );
      const startedAt = new Date();
      try {
        const code = await runCommand(
          command,
          ctx.worktree,
          {
            ...slotEnv,
            E2E_PORT: String(entry.port),
            STUB_API_PORT: String(entry.port + STUB_API_OFFSET),
            STUB_AUTH_PORT: String(entry.port + STUB_AUTH_OFFSET),
          },
          true,
          onChild,
        );
        if (code !== 0) keepRun(ctx, startedAt);
        return code;
      } finally {
        release();
        process.off('exit', release);
      }
    },
  );
};

const keepRun = (ctx: Context, startedAt: Date) => {
  let path: string | null;
  try {
    path = keepFailures({
      dir: failuresDir(ctx.shared),
      name:
        process.env[FAILURES_NAME_ENV] ??
        runFolderName(startedAt, ctx.worktreeName, ctx.branch),
      results: webTestResults(ctx.worktree),
      since: startedAt.getTime(),
    });
  } catch (error) {
    // the run's own exit code is what counts; a full disk only loses the copy
    console.error(`[e2e] could not keep the failures: ${String(error)}`);
    return;
  }
  if (path) {
    console.error(
      `[e2e] failures kept in ${path} (pnpm --filter @tvseri.es/web exec playwright show-trace <test>/trace.zip)`,
    );
  }
};
