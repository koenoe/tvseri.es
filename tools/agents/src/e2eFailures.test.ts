import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { keepFailures, runFolderName } from './e2eFailures.ts';

let root: string;
let results: string;
let kept: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'agents-e2e-failures-'));
  results = join(root, 'test-results');
  kept = join(root, 'e2e-failures');
});
afterEach(() => {
  rmSync(root, { force: true, recursive: true });
});

const failedTest = (name: string) => {
  mkdirSync(join(results, name), { recursive: true });
  writeFileSync(join(results, name, 'trace.zip'), name);
};

describe('runFolderName', () => {
  it('sorts by time and names the worktree and branch, as one path segment', () => {
    const at = new Date('2026-12-05T20:39:07.123Z');
    expect(runFolderName(at, 'e2e-traces', 'fix/e2e-traces')).toBe(
      '2026-12-05T20-39-07Z-e2e-traces-fix_e2e-traces',
    );
    expect(runFolderName(at, 'w', 'b', 'e2e slow placeholders')).toBe(
      '2026-12-05T20-39-07Z-w-b-e2e_slow_placeholders',
    );
  });
});

describe('keepFailures', () => {
  it('copies the run’s test-results, traces included, and returns where', () => {
    failedTest('profile-coming-back-chromium');
    writeFileSync(join(results, '.last-run.json'), '{"status":"failed"}');
    const path = keepFailures({ dir: kept, name: 'run-1', results, since: 0 });
    expect(path).toBe(join(kept, 'run-1'));
    expect(
      readFileSync(
        join(kept, 'run-1', 'profile-coming-back-chromium', 'trace.zip'),
        'utf8',
      ),
    ).toBe('profile-coming-back-chromium');
    expect(existsSync(join(kept, 'run-1', '.last-run.json'))).toBe(true);
  });

  it('keeps nothing when no test left output (a build that failed first)', () => {
    mkdirSync(results);
    writeFileSync(join(results, '.last-run.json'), '{"status":"failed"}');
    expect(
      keepFailures({ dir: kept, name: 'run-1', results, since: 0 }),
    ).toBeNull();
    expect(
      keepFailures({ dir: kept, name: 'run-2', results: join(root, 'none') }),
    ).toBeNull();
    expect(existsSync(kept)).toBe(false);
  });

  it('keeps nothing an earlier run left behind', () => {
    failedTest('old-failure');
    const old = new Date('2026-12-01T00:00:00Z');
    utimesSync(join(results, 'old-failure'), old, old);
    expect(
      keepFailures({
        dir: kept,
        name: 'run-1',
        results,
        since: Date.parse('2026-12-05T00:00:00Z'),
      }),
    ).toBeNull();
  });

  it('keeps only the newest runs', () => {
    failedTest('a-failure');
    for (const name of ['2026-12-01-a', '2026-12-02-b', '2026-12-03-c']) {
      mkdirSync(join(kept, name), { recursive: true });
    }
    keepFailures({ dir: kept, keep: 2, name: '2026-12-04-d', results });
    expect(readdirSync(kept).sort()).toEqual(['2026-12-03-c', '2026-12-04-d']);
  });
});
