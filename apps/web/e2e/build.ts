/**
 * The e2e web server's build step (`playwright.config.ts`): `next build`,
 * or, under `E2E_REUSE_BUILD=1` (set by `pnpm agents:e2e`, never in CI), the
 * `.next` an earlier run built from this exact tree and env. A gate runs the
 * suite and then the slow placeholder pass on the same tree, and the second
 * build was a copy of the first.
 *
 * Stale builds are what this must never serve (one once passed broken code
 * in CI): the key is the tree git would commit right now (tracked edits and
 * untracked files, the index as it stands) plus the env the build reads, and
 * the stamp names the `.next/BUILD_ID` it was written for, so any other build
 * in between (`agents:checks`' own) voids it. CI keeps cold builds.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

const STAMP = 'e2e-build.json';

/** Env the build reads: what the config passes it, Next's own and the runtime's */
const readsEnv = (name: string) =>
  /^(API_|AUTH_URL$|EXPOSE_TESTING_API$|SECRET_KEY$|NEXT_|NODE_ENV$|VERCEL)/.test(
    name,
  );

/**
 * The tree `git add -A && git write-tree` would give, written through a copy
 * of the index so git's own stays as it is. The copy keeps the index's stat
 * cache, so only changed files are hashed.
 */
const treeOf = (root: string): string => {
  const git = (args: readonly string[], index?: string) =>
    execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      env: index ? { ...process.env, GIT_INDEX_FILE: index } : process.env,
    }).trim();
  const dir = mkdtempSync(join(tmpdir(), 'e2e-build-'));
  try {
    const index = join(dir, 'index');
    const own = resolve(root, git(['rev-parse', '--git-path', 'index']));
    if (existsSync(own)) copyFileSync(own, index);
    git(['add', '-A', '--', '.'], index);
    return git(['write-tree'], index);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};

export const buildKey = (
  root: string,
  env: Readonly<Record<string, string | undefined>>,
): string => {
  const read = Object.entries(env)
    .filter(([name]) => readsEnv(name))
    .sort(([a], [b]) => a.localeCompare(b));
  return createHash('sha256')
    .update(
      JSON.stringify({ env: read, node: process.version, tree: treeOf(root) }),
    )
    .digest('hex');
};

type Files = Record<string, readonly [size: number, mtime: number]>;

/** Every file of the build, by size and mtime: a write by anything since shows */
const filesOf = (dist: string): Files =>
  Object.fromEntries(
    readdirSync(dist, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(dist, join(entry.parentPath, entry.name)))
      .filter((file) => file !== STAMP)
      .sort()
      .map((file) => {
        const { mtimeMs, size } = statSync(join(dist, file));
        return [file, [size, mtimeMs] as const];
      }),
  );

/**
 * The files of `dist` that differ from the stamp's, or null when there is no
 * stamp for `key`: an empty list means the build is exactly as it was built.
 */
export const changedSinceBuild = (
  dist: string,
  key: string,
): string[] | null => {
  let stamp: unknown;
  try {
    stamp = JSON.parse(readFileSync(join(dist, STAMP), 'utf8'));
  } catch {
    return null;
  }
  if (
    typeof stamp !== 'object' ||
    stamp === null ||
    !('key' in stamp) ||
    !('files' in stamp) ||
    stamp.key !== key
  ) {
    return null;
  }
  const built = JSON.stringify(stamp.files);
  const then: Files = JSON.parse(built);
  const now = filesOf(dist);
  return [...new Set([...Object.keys(then), ...Object.keys(now)])].filter(
    (file) => JSON.stringify(then[file]) !== JSON.stringify(now[file]),
  );
};

export const reusableBuild = (dist: string, key: string): boolean =>
  changedSinceBuild(dist, key)?.length === 0;

export const stampBuild = (dist: string, key: string) => {
  writeFileSync(
    join(dist, STAMP),
    JSON.stringify({ files: filesOf(dist), key }),
  );
};

/** `.env*` files Next loads: ignored by git, so their size and mtime join the key (never their contents) */
const envFiles = (web: string) =>
  ['.env', '.env.local', '.env.production', '.env.production.local'].map(
    (file) => {
      const path = join(web, file);
      if (!existsSync(path)) return null;
      const { mtimeMs, size } = statSync(path);
      return [file, mtimeMs, size];
    },
  );

// stderr: Playwright prints a web server's stderr, not its stdout
const main = () => {
  const web = resolve(import.meta.dirname, '..');
  const dist = join(web, '.next');
  const reuse = process.env.E2E_REUSE_BUILD === '1' && !process.env.CI;
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
    cwd: web,
    encoding: 'utf8',
  }).trim();
  const key = () =>
    `${buildKey(root, process.env)}:${JSON.stringify(envFiles(web))}`;
  const before = reuse ? key() : null;
  const changed = before ? changedSinceBuild(dist, before) : null;
  if (changed?.length === 0) {
    console.error(
      '[e2e build] reusing .next: built from this exact tree and env',
    );
    return 0;
  }
  if (changed) {
    console.error(
      `[e2e build] building: ${changed.length} files of .next changed since its build (${changed.slice(0, 5).join(', ')})`,
    );
  }
  rmSync(join(dist, STAMP), { force: true });
  const { status } = spawnSync('next', ['build'], { stdio: 'inherit' });
  if (status !== 0) return status ?? 1;
  // A file saved during the build may or may not be in it: no stamp then
  if (before && key() === before) stampBuild(dist, before);
  return 0;
};

if (import.meta.main) process.exit(main());
