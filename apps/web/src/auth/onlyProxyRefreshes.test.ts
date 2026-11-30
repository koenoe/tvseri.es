import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Only the proxy refreshes a session: OpenAuth rotates refresh tokens, and
 * only the proxy can write the new cookie for the request it forwards. Every
 * other `resolveSession` call is read-only (auth-9).
 */

const SRC = path.join(import.meta.dirname, '..');

const sourceFiles = (dir: string): ReadonlyArray<string> =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return sourceFiles(file);
    }
    return /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.')
      ? [file]
      : [];
  });

/** Each `resolveSession(…)` call's arguments, by file (relative to src) */
function resolveSessionCalls(): ReadonlyArray<
  Readonly<{ args: string; file: string }>
> {
  return sourceFiles(SRC).flatMap((file) => {
    const source = readFileSync(file, 'utf8');
    return [...source.matchAll(/\bresolveSession\(/g)].map((match) => {
      let depth = 1;
      let end = (match.index ?? 0) + match[0].length;
      while (depth > 0 && end < source.length) {
        depth += source[end] === '(' ? 1 : source[end] === ')' ? -1 : 0;
        end++;
      }
      const start = (match.index ?? 0) + match[0].length;
      return {
        args: source.slice(start, end - 1),
        file: path.relative(SRC, file),
      };
    });
  });
}

describe('only the proxy refreshes (auth-9)', () => {
  const calls = resolveSessionCalls().filter(
    // its own definition
    ({ file, args }) => !(file === 'auth/session.ts' && args.includes(':')),
  );

  // Every call the scan must see, so the mode check below can't pass on an
  // aliased import (arrayContaining would not count the repeated file)
  it('finds the session readers', () => {
    const count = (file: string) =>
      calls.filter((call) => call.file === file).length;
    expect(count('auth/requestSession.ts')).toBe(2);
    expect(count('proxy.ts')).toBe(1);
  });

  it('calls resolveSession in refresh mode in proxy.ts only, and read-only everywhere else', () => {
    for (const { args, file } of calls) {
      const mode = /mode: '([a-z-]+)'/.exec(args)?.[1];
      expect(mode, file).toBe(file === 'proxy.ts' ? 'refresh' : 'read-only');
    }
  });

  it('asks the auth server for a refresh only through the shared refresher', () => {
    const refreshers = sourceFiles(SRC).filter((file) =>
      /getAuthClient\(\)\.refresh\(|\bcreateRefresher\(/.test(
        readFileSync(file, 'utf8'),
      ),
    );
    expect(refreshers.map((file) => path.relative(SRC, file)).sort()).toEqual([
      'auth/refresh.ts',
      'auth/session.ts',
    ]);
  });
});
