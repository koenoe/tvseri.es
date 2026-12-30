import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

import { changedAndDiskReaders } from './vitestChanged';

let repo: string;
let app: string;

const git = (...args: string[]) =>
  execFileSync('git', args, { cwd: repo, stdio: 'pipe' });

const write = (file: string, text: string) => {
  const full = path.join(repo, file);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, text);
};

const commit = () => {
  git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x');
};

const changedSince = async (since: string) =>
  (
    await changedAndDiskReaders(app, ['src/**/*.ts']).findChangedFiles({
      changedSince: since,
    })
  )
    .map((file) => path.relative(repo, file))
    .sort();

beforeEach(() => {
  repo = realpathSync(mkdtempSync(path.join(tmpdir(), 'changed-')));
  app = path.join(repo, 'app');
  git('init', '-qb', 'main');
  write('app/src/a.ts', 'export const a = 1;');
  write('app/src/a.test.ts', "import { a } from './a';");
  write('app/src/scan.test.ts', "import { readFileSync } from 'node:fs';");
  write('shared/b.ts', 'export const b = 1;');
  commit();
  git('switch', '-qc', 'work');
});

describe('changedAndDiskReaders', () => {
  it('names nothing when nothing changed, the disk readers included', async () => {
    expect(await changedSince('main')).toEqual([]);
  });

  it('names what is committed, edited and new, and the files that read the disk', async () => {
    write('app/src/a.ts', 'export const a = 2;');
    commit();
    write('shared/b.ts', 'export const b = 2;');
    write('app/src/new (1).ts', '');

    expect(await changedSince('main')).toEqual([
      'app/src/a.ts',
      'app/src/new (1).ts',
      'app/src/scan.test.ts',
      'shared/b.ts',
    ]);
  });

  it('leaves out what only the base branch changed since', async () => {
    write('app/src/a.ts', 'export const a = 2;');
    commit();
    git('switch', '-q', 'main');
    write('shared/b.ts', 'export const b = 3;');
    commit();
    git('switch', '-q', 'work');

    expect(await changedSince('main')).not.toContain('shared/b.ts');
  });

  it('fails on a base it does not know, so no run passes for having picked nothing', async () => {
    await expect(changedSince('no-such-branch')).rejects.toThrow();
  });
});
