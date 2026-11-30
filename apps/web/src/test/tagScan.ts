import { readFileSync } from 'node:fs';

import { sourceFiles } from './sourceFiles';

/** A source file without its comments, for tests that scan the source */
export const codeOf = (file: string): string =>
  readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

/** The `tags.*` builders a piece of code passes straight to `fn(` */
export const tagBuilders = (source: string, fn: string): ReadonlySet<string> =>
  new Set(
    [...source.matchAll(new RegExp(`\\b${fn}\\(\\s*tags\\.(\\w+)`, 'g'))].map(
      (match) => match[1] ?? '',
    ),
  );

/**
 * Every `tags` builder an invalidation under `dir` names (`updateTag`,
 * `revalidateTag`, or a loop of either over built tags): entries under such
 * a tag can expire before their cacheLife
 */
export const invalidatedTags = (dir: string): ReadonlySet<string> =>
  new Set(
    sourceFiles(dir).flatMap((file) => {
      const source = codeOf(file);
      return [
        ...tagBuilders(source, 'updateTag'),
        ...tagBuilders(source, 'revalidateTag'),
        ...(/\b(updateTag|revalidateTag)\(tag\b/.test(source)
          ? [...source.matchAll(/\btags\.(\w+)/g)].map(
              (match) => match[1] ?? '',
            )
          : []),
      ];
    }),
  );
