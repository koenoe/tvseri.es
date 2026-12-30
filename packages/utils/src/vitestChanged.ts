import { execFileSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** The part of Vitest's `VCSProvider` that this one uses */
type ChangedFiles = Readonly<{
  findChangedFiles: (
    options: Readonly<{ changedSince?: string | boolean }>,
  ) => Promise<string[]>;
}>;

const READS_DISK = /from 'node:fs'/;

/**
 * What `vitest --changed <base>` starts from in a package whose tests also
 * read files (sources they scan, `infra/`, the extension). Vitest follows
 * imports, so a file that is read is invisible to it: whenever anything
 * changed, the files of `include` that read the disk count as changed too.
 */
export const changedAndDiskReaders = (
  root: string,
  include: ReadonlyArray<string>,
): ChangedFiles => ({
  findChangedFiles: async ({ changedSince }) => {
    const git = (cwd: string, ...args: string[]) =>
      execFileSync('git', args, { cwd, encoding: 'utf8' });
    const repo = git(root, 'rev-parse', '--show-toplevel').trim();
    const list = (...args: string[]) =>
      git(repo, ...args)
        .split('\0')
        .filter(Boolean)
        .map((file) => path.join(repo, file));

    const since =
      typeof changedSince === 'string'
        ? git(repo, 'merge-base', changedSince, 'HEAD').trim()
        : 'HEAD';
    const changed = [
      ...list('diff', '--name-only', '-z', since),
      ...list('ls-files', '--others', '--exclude-standard', '-z'),
    ];
    if (changed.length === 0) {
      return [];
    }
    const readers = globSync([...include], { cwd: root })
      .map((file) => path.join(root, file))
      .filter((file) => READS_DISK.test(readFileSync(file, 'utf8')));
    return [...new Set([...changed, ...readers])];
  },
});
