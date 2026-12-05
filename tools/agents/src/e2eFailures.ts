import { cpSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * A failed Playwright run's output (traces, screenshots, error context),
 * copied out of the worktree: the next run in it clears `test-results`,
 * and twice a flake's only trace went with it.
 */
export const failuresDir = (shared: string): string =>
  join(shared, 'e2e-failures');

/** Set by `agents:gate` so its summary can name each e2e step's copy */
export const FAILURES_NAME_ENV = 'AGENTS_E2E_FAILURES_NAME';

/** Where Playwright writes, from the web's config (its default outputDir) */
export const webTestResults = (worktree: string): string =>
  join(worktree, 'apps', 'web', 'test-results');

/** The newest runs kept; older ones are removed as new ones arrive */
const KEEP = 20;

/** One path segment of letters, digits, `.`, `_` and `-` */
const segment = (value: string) => value.replace(/[^A-Za-z0-9._-]+/g, '_');

/** `<UTC time>-<worktree>-<branch>[-<step>]`: sorts by time, oldest first */
export const runFolderName = (
  at: Date,
  worktreeName: string,
  branch: string,
  step?: string,
): string => {
  const time = `${at.toISOString().slice(0, 19).replaceAll(':', '-')}Z`;
  const parts = [time, worktreeName, branch, ...(step ? [step] : [])];
  return parts.map(segment).join('-');
};

const modifiedAt = (path: string): number => {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return 0;
  }
};

/**
 * Copies `results` to `<dir>/<name>` when a test of this run left output
 * there (with `retain-on-failure` only failed tests do), then removes all but
 * the newest `keep` runs. Returns the copy's path, or null when there was
 * nothing of this run to keep: a build that failed before any test, or a
 * folder an earlier run left (modified before `since`).
 */
export const keepFailures = ({
  dir,
  keep = KEEP,
  name,
  results,
  since = 0,
}: Readonly<{
  dir: string;
  keep?: number;
  name: string;
  results: string;
  since?: number;
}>): string | null => {
  let entries: string[];
  try {
    entries = readdirSync(results).filter(
      (entry) => entry !== '.last-run.json',
    );
  } catch {
    return null;
  }
  const fresh = entries.some(
    (entry) => modifiedAt(join(results, entry)) >= since,
  );
  if (!fresh) return null;
  const target = join(dir, name);
  cpSync(results, target, { recursive: true });
  const runs = readdirSync(dir).sort();
  for (const old of runs.slice(0, Math.max(0, runs.length - keep))) {
    // another run may be pruning the same folder at once
    rmSync(join(dir, old), { force: true, recursive: true });
  }
  return target;
};
