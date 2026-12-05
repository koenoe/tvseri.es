import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildKey, reusableBuild, stampBuild } from '../e2e/build.ts';

// A throwaway repo: the key is read from git, never from this checkout
let repo: string;
const gitEnv = {
  ...Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')),
  ),
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  NODE_ENV: 'test',
} as const;
const git = (...args: string[]) =>
  spawnSync(
    'git',
    ['-c', 'user.email=agent@example.com', '-c', 'user.name=agent', ...args],
    { cwd: repo, encoding: 'utf8', env: gitEnv },
  );
const write = (file: string, text: string) =>
  writeFileSync(join(repo, file), text);

const ENV = {
  API_URL: 'http://localhost:4190',
  AUTH_URL: 'http://localhost:4290',
  EXPOSE_TESTING_API: '1',
};

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'web-e2e-build-'));
  git('init', '-q', '-b', 'main');
  write('.gitignore', 'ignored.txt\n.next/\n');
  write('page.tsx', 'one');
  git('add', '-A');
  git('commit', '-q', '-m', 'init');
});

afterEach(() => {
  rmSync(repo, { force: true, recursive: true });
});

describe('buildKey', () => {
  it('is the same for the same tree and env', () => {
    expect(buildKey(repo, ENV)).toBe(buildKey(repo, ENV));
  });

  it('changes with an uncommitted edit, staged or not', () => {
    const before = buildKey(repo, ENV);
    write('page.tsx', 'two');
    const edited = buildKey(repo, ENV);
    expect(edited).not.toBe(before);
    git('add', 'page.tsx');
    expect(buildKey(repo, ENV)).toBe(edited);
  });

  it('changes with a new untracked file, not with an ignored one', () => {
    const before = buildKey(repo, ENV);
    write('ignored.txt', 'x');
    expect(buildKey(repo, ENV)).toBe(before);
    write('new.tsx', 'x');
    expect(buildKey(repo, ENV)).not.toBe(before);
  });

  it('changes with the env the build reads (another stub port)', () => {
    expect(
      buildKey(repo, { ...ENV, API_URL: 'http://localhost:4191' }),
    ).not.toBe(buildKey(repo, ENV));
  });

  it("leaves git's own index alone", () => {
    write('new.tsx', 'x');
    buildKey(repo, ENV);
    expect(git('status', '--porcelain').stdout).toBe('?? new.tsx\n');
  });
});

describe('reusableBuild', () => {
  let dist: string;
  beforeEach(() => {
    dist = join(repo, '.next');
    mkdirSync(join(dist, 'server', 'app'), { recursive: true });
    writeFileSync(join(dist, 'BUILD_ID'), 'build-1');
    writeFileSync(join(dist, 'server', 'app', 'show.html'), 'built');
  });

  it('is false until a build is stamped', () => {
    expect(reusableBuild(dist, 'key')).toBe(false);
  });

  it('is true for the stamped key and an untouched build', () => {
    stampBuild(dist, 'key');
    expect(reusableBuild(dist, 'key')).toBe(true);
  });

  it('is false for another key', () => {
    stampBuild(dist, 'key');
    expect(reusableBuild(dist, 'other')).toBe(false);
  });

  it('is false once another build replaced the stamped one', () => {
    stampBuild(dist, 'key');
    writeFileSync(join(dist, 'BUILD_ID'), 'build-2');
    expect(reusableBuild(dist, 'key')).toBe(false);
  });

  it('is false once the server wrote into the build (a regenerated page)', () => {
    stampBuild(dist, 'key');
    writeFileSync(join(dist, 'server', 'app', 'show.html'), 'regenerated');
    expect(reusableBuild(dist, 'key')).toBe(false);
    stampBuild(dist, 'key');
    writeFileSync(join(dist, 'server', 'app', 'new.html'), 'written');
    expect(reusableBuild(dist, 'key')).toBe(false);
  });
});
