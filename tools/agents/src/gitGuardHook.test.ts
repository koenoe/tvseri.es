import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const HOOK = join(
  import.meta.dirname,
  '..',
  'git-guard',
  'reference-transaction',
);
const BLOCKED = 'git stash is blocked';

// A throwaway repo with its own stash list: nothing here touches the shared one
let repo: string;
const env = {
  ...Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')),
  ),
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
};

const git = (args: readonly string[], guarded = true) => {
  const result = spawnSync(
    'git',
    [
      '-c',
      'user.email=agent@example.com',
      '-c',
      'user.name=agent',
      '-c',
      `core.hooksPath=${guarded ? join(repo, '.hooks') : join(repo, '.none')}`,
      ...args,
    ],
    { cwd: repo, encoding: 'utf8', env },
  );
  return { code: result.status, stderr: result.stderr, stdout: result.stdout };
};

const write = (text: string) => writeFileSync(join(repo, 'file'), text);
const read = () => readFileSync(join(repo, 'file'), 'utf8');
const stashes = () => git(['stash', 'list']).stdout.trim().split('\n');

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'agents-git-guard-'));
  mkdirSync(join(repo, '.hooks'));
  copyFileSync(HOOK, join(repo, '.hooks', 'reference-transaction'));
  chmodSync(join(repo, '.hooks', 'reference-transaction'), 0o755);
  writeFileSync(join(repo, '.gitignore'), '.hooks\n.none\n');
  git(['init', '-q', '-b', 'main']);
  write('committed');
  git(['add', '.']);
  git(['commit', '-qm', 'init']);
  // another worktree's stash (the list is shared), made without the guard
  write('theirs');
  git(['stash', 'push', '-q', '-m', 'theirs'], false);
});
afterEach(() => {
  rmSync(repo, { force: true, recursive: true });
});

describe('the stash guard hook', () => {
  it('refuses a stash and leaves the files as they were', () => {
    write('mine');
    const result = git(['stash', 'push', '-m', 'mine']);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain(BLOCKED);
    expect(read()).toBe('mine');
    expect(stashes()).toEqual(['stash@{0}: On main: theirs']);
  });

  it('lets only the pack-refs subcommand through, not a line that names it', () => {
    write('mine');
    expect(git(['stash', 'push', '-m', 'pack-refs']).stderr).toContain(BLOCKED);
    expect(stashes()).toHaveLength(1);
  });

  it('refuses to clear the list', () => {
    expect(git(['stash', 'clear']).stderr).toContain(BLOCKED);
    expect(stashes()).toEqual(['stash@{0}: On main: theirs']);
  });

  it('lets pack-refs and gc pack the stash ref', () => {
    const pack = git(['pack-refs', '--all']);
    expect(pack.stderr).not.toContain(BLOCKED);
    expect(pack.code).toBe(0);
    write('again');
    git(['stash', 'push', '-q', '-m', 'again'], false);
    // gc exits 0 even when its pack-refs fails, so only stderr tells
    const gc = git(['gc', '-q']);
    expect(gc.stderr).not.toContain(BLOCKED);
    expect(gc.stderr).not.toContain('failed to run pack-refs');
    expect(stashes()).toHaveLength(2);
  });
});
