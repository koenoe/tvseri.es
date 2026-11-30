import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import {
  configDefaults,
  type TestProjectInlineConfiguration,
} from 'vitest/config';

/**
 * A file that changes the process (env vars, TZ, listeners). In a vm pool the
 * process outlives the file, so the change would reach the next file.
 */
const CHANGES_PROCESS =
  /\bstubEnv\(|process\.env|process\.(on|once|off|emit|exit|chdir)\b/;

const escapeGlob = (file: string) => file.replace(/[()[\]{}*?!+@]/g, '\\$&');

/**
 * The test files that keep a process of their own: the ones that change it,
 * and `ownRealm`, files that need Node's single realm (relative to `root`).
 */
export const ownProcessFiles = (
  root: string,
  include: ReadonlyArray<string>,
  ownRealm: ReadonlyArray<string> = [],
) => {
  const files = globSync([...include], { cwd: root });
  // A renamed file would otherwise drop into the vm pool unnoticed
  const missing = ownRealm.filter((file) => !files.includes(file));
  if (missing.length > 0) {
    throw new Error(`vitestPools: no test file ${missing.join(', ')}`);
  }
  return files
    .filter(
      (file) =>
        ownRealm.includes(file) ||
        CHANGES_PROCESS.test(readFileSync(path.join(root, file), 'utf8')),
    )
    .sort();
};

/**
 * Vitest projects that run most test files in a vm pool: a fresh vm context
 * per file (its own globals and modules) inside a long-lived worker that
 * loads the runtime and jsdom once, instead of a new process per file. That
 * is several times faster. The process is still shared, so the files
 * `ownProcessFiles` picks keep the default pool, a process per file.
 */
export const vitestPools = (
  root: string,
  include: ReadonlyArray<string>,
  ownRealm: ReadonlyArray<string> = [],
): TestProjectInlineConfiguration[] => {
  const own = ownProcessFiles(root, include, ownRealm).map(escapeGlob);
  const vm: TestProjectInlineConfiguration = {
    extends: true,
    test: {
      exclude: [...configDefaults.exclude, ...own],
      include: [...include],
      name: 'vm',
      pool: 'vmForks',
    },
  };
  // An empty include would fall back to Vitest's default globs
  return own.length === 0
    ? [vm]
    : [vm, { extends: true, test: { include: own, name: 'process' } }];
};
