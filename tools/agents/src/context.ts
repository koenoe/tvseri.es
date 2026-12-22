import { basename, dirname, join, resolve } from 'node:path';
import { git } from './exec.ts';
import { ensureDir } from './fsx.ts';

export type PortRange = Readonly<{ first: number; last: number }>;

/** The web servers' ports, first come first served (`claimPortBlock`). +1000 and +1100 are the stub API and stub auth (the e2e rig's convention). */
export const WEB_PORTS: PortRange = { first: 3110, last: 3199 };
export const STUB_API_OFFSET = 1000;
export const STUB_AUTH_OFFSET = 1100;

/** Every port the tools hand out, for spotting listeners nobody registered. */
export const ALL_AGENT_PORTS: readonly PortRange[] = [
  0,
  STUB_API_OFFSET,
  STUB_AUTH_OFFSET,
].map((offset) => ({
  first: WEB_PORTS.first + offset,
  last: WEB_PORTS.last + offset,
}));

/**
 * Shared state lives next to the checkouts, outside every worktree:
 * `<parent of the main checkout>/.tvseries-agents`, or `TVSERIES_AGENTS_DIR`.
 */
export const sharedDirFor = (
  mainCheckout: string,
  env: NodeJS.ProcessEnv = process.env,
): string =>
  env.TVSERIES_AGENTS_DIR
    ? resolve(env.TVSERIES_AGENTS_DIR)
    : join(dirname(mainCheckout), '.tvseries-agents');

export type Context = Readonly<{
  branch: string;
  /** Where the command was invoked (pnpm keeps it in INIT_CWD). */
  cwd: string;
  /** The main checkout (owner of the shared `.git`). */
  mainCheckout: string;
  shared: string;
  /** Top level of the calling worktree. */
  worktree: string;
  /** Folder name of the worktree, unique per machine. */
  worktreeName: string;
}>;

const invocationCwd = (): string =>
  resolve(process.env.INIT_CWD ?? process.cwd());

export const resolveContext = (cwd = invocationCwd()): Context => {
  const worktree = git(cwd, ['rev-parse', '--show-toplevel']);
  const commonDir = git(cwd, [
    'rev-parse',
    '--path-format=absolute',
    '--git-common-dir',
  ]);
  if (!worktree || !commonDir) {
    throw new Error(`Not inside a git worktree of this repo: ${cwd}`);
  }
  const mainCheckout = dirname(commonDir);
  return {
    branch: git(cwd, ['branch', '--show-current']) || '(detached)',
    cwd,
    mainCheckout,
    shared: ensureDir(sharedDirFor(mainCheckout)),
    worktree,
    worktreeName: basename(worktree),
  };
};
