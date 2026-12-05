import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Rules about how apps/web's source is written that no lint rule can
 * express. Each rule is a function over sources, run on a seeded breach
 * first, so a scan that silently matches nothing fails too.
 */

const SRC = import.meta.dirname;

type Source = Readonly<{ file: string; text: string }>;

function walk(dir: string): ReadonlyArray<string> {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return walk(file);
    }
    return /\.(?:tsx?|css)$/.test(entry.name) ? [file] : [];
  });
}

/** Every .ts, .tsx and .css file under src, tests aside, relative to src */
const SOURCES: ReadonlyArray<Source> = walk(SRC)
  .filter((file) => !/\.test\.tsx?$/.test(file))
  .map((file) => ({
    file: path.relative(SRC, file),
    text: readFileSync(file, 'utf8'),
  }));

/** Comments out, so a rule only sees code (a `//` after `:` is a URL) */
const withoutComments = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\/|(^|[^:\\])\/\/[^\n]*/g, '$1');

const filesMatching = (
  sources: ReadonlyArray<Source>,
  pattern: RegExp,
  allowed: Readonly<Record<string, string>> = {},
) =>
  sources
    .filter(({ file }) => !(file in allowed))
    .filter(({ text }) => pattern.test(withoutComments(text)))
    .map(({ file }) => file);

const seed = (file: string, text: string): Source => ({ file, text });

/** The deep poster shadow's numbers, in any spelling: `0 10px 24px -8px`, `0_10px_24px_-8px` */
const DEEP_SHADOW = /10px[\s_]+24px[\s_]+-8px/;

describe('the deep poster shadow', () => {
  it('catches a seeded copy', () => {
    expect(
      filesMatching(
        [seed('components/Tile.tsx', "'shadow-[0_10px_24px_-8px_black]'")],
        DEEP_SHADOW,
      ),
    ).toEqual(['components/Tile.tsx']);
  });

  it('is written once, as --shadow-tile-deep, and used by name everywhere else', () => {
    expect(filesMatching(SOURCES, DEEP_SHADOW)).toEqual(['app/globals.css']);
  });
});

/**
 * The files that may name the `__tvseries_user` display cookie. It is
 * cosmetic and forgeable, so everything else reads it through
 * `readDisplayUsername`.
 */
const DISPLAY_COOKIE_NAMERS: Readonly<Record<string, string>> = {
  'app/(site)/dev/style-guide/_sections/ChromeSection.tsx':
    'dev-only instructions that name it',
  'auth/cookies.ts': 'defines it',
  'auth/displayUsername.ts': 'readDisplayUsername, the one reader',
  'auth/sessionCookies.ts': 'sets and deletes it with the session',
  'components/menu/displayCookie.ts': 'expires it when the menu signs out',
  'lib/viewer/viewerHintsScript.ts':
    "the pre-paint script inlines readDisplayUsername's readCookieUser",
  'proxy.ts': 'renews or deletes it; its matcher needs the literal name',
};

const DISPLAY_COOKIE = /\bUSER_DISPLAY_COOKIE_NAME\b|__tvseries_user/;

const READ_IT_THROUGH_READ_DISPLAY_USERNAME =
  'Read the display cookie only through readDisplayUsername (src/auth/displayUsername.ts): it is cosmetic and forgeable, never who the viewer is';

describe('the display cookie', () => {
  it('catches a seeded reader, not a comment', () => {
    expect(
      filesMatching(
        [
          seed('a.tsx', "document.cookie.includes('__tvseries_user=')"),
          seed('b.ts', "import { USER_DISPLAY_COOKIE_NAME } from './cookies';"),
          seed('c.ts', '// the cookie (`USER_DISPLAY_COOKIE_NAME`)'),
          seed('auth/cookies.ts', "const N = '__tvseries_user';"),
        ],
        DISPLAY_COOKIE,
        DISPLAY_COOKIE_NAMERS,
      ),
    ).toEqual(['a.tsx', 'b.ts']);
  });

  it('is named only by its definition, its reader and its writers', () => {
    expect(
      filesMatching(SOURCES, DISPLAY_COOKIE, DISPLAY_COOKIE_NAMERS),
      READ_IT_THROUGH_READ_DISPLAY_USERNAME,
    ).toEqual([]);
  });
});

/** `transition-all`, or `transition: all` / `transition-property: all` in CSS */
const TRANSITION_ALL =
  /\btransition-all\b|\btransition(?:-property)?\s*:\s*all\b/;

describe('transitions', () => {
  it('catches a seeded `all`', () => {
    expect(
      filesMatching(
        [
          seed('a.tsx', "className='transition-all duration-200'"),
          seed('b.css', '.x { transition: all 0.2s; }'),
          seed('c.tsx', "className='transition-[opacity,transform]'"),
        ],
        TRANSITION_ALL,
      ),
    ).toEqual(['a.tsx', 'b.css']);
  });

  it('name their properties', () => {
    expect(
      filesMatching(SOURCES, TRANSITION_ALL),
      'Name the properties a transition animates (transform, opacity…), never `all`: it animates layout and colour changes nobody designed',
    ).toEqual([]);
  });
});
