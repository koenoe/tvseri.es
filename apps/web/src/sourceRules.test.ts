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

/** The page container's width: `max-w-page`, 1280px with its padding */
const PAGE_PX = 1280;
const PX_PER_REM = 16;
const PX_PER_SPACING_STEP = 4;

/** A max width: `max-w-180`, `max-w-[973px]`, `max-w-[90rem]`, `max-w-screen-2xl`, or CSS `max-width: 1400px` */
const MAX_WIDTH =
  /\bmax-w-(?:(\d+(?:\.\d+)?)\b(?![\w-])|\[(\d+(?:\.\d+)?)(px|rem)\]|(screen)\b)|\bmax-width\s*:\s*(\d+(?:\.\d+)?)(px|rem)\b/g;

/** `file: class` for every max width above the page container's */
function widerThanPage(sources: ReadonlyArray<Source>): ReadonlyArray<string> {
  return sources.flatMap(({ file, text }) =>
    [...withoutComments(text).matchAll(MAX_WIDTH)]
      .filter(([, steps, bracket, bracketUnit, screen, css, cssUnit]) => {
        if (screen) {
          return true;
        }
        const px = steps
          ? Number(steps) * PX_PER_SPACING_STEP
          : Number(bracket ?? css) *
            ((bracketUnit ?? cssUnit) === 'rem' ? PX_PER_REM : 1);
        return px > PAGE_PX;
      })
      .map(([match]) => `${file}: ${match}`),
  );
}

describe('the page width', () => {
  it('catches a seeded wider column', () => {
    expect(
      widerThanPage([
        seed(
          'a.tsx',
          "'max-w-page max-w-180 max-w-[1472px] max-w-400 max-w-[90rem] max-w-screen-2xl max-w-full'",
        ),
        seed('b.css', '.x { max-width: 1400px; } .y { max-width: 600px; }'),
      ]),
    ).toEqual([
      'a.tsx: max-w-[1472px]',
      'a.tsx: max-w-400',
      'a.tsx: max-w-[90rem]',
      'a.tsx: max-w-screen',
      'b.css: max-width: 1400px',
    ]);
  });

  it('stays the page container: 1280px, and nothing is wider', () => {
    const container = SOURCES.find(
      ({ file }) => file === 'app/globals.css',
    )?.text.match(/--container-page:\s*(\d+)px/)?.[1];
    const message =
      'The page container is max-w-page (1280px with its padding, a 1216px column); a wider page was tried and reverted';
    expect(Number(container), message).toBe(PAGE_PX);
    expect(widerThanPage(SOURCES), message).toEqual([]);
  });
});

/**
 * The files that may set text in plain pink (`#ff0080`). It is under AA for
 * small text on every ground (4.27:1 on the page's, 3.71:1 on a card), so
 * text takes `text-pink-light` (`tokenContrast.test.ts` holds both to the
 * grounds); plain pink stays for marks (dots, fills, rings, bars).
 */
const PLAIN_PINK_TEXT_SETTERS: Readonly<Record<string, string>> = {
  'app/(site)/dev/style-guide/_sections/TypeSection.tsx':
    'the style guide shows the token itself',
};

/**
 * Plain pink as a text colour, in any spelling: `text-pink` (any variant or
 * modifier, `[&_.sn]:text-pink`), `text-[#ff0080]`, `text-[rgb(255_0_128)]`,
 * `text-(--color-pink)`, or CSS `color:` with the hex, the rgb() or the token
 */
const PLAIN_PINK_TEXT =
  /\btext-pink(?![\w-])|\btext-\[(?:#ff0080|rgb\(255_0_128)|\btext-\((?:color:)?--color-pink\)|(?<![\w-])color\s*:\s*(?:#ff0080|rgb\(255[\s,]+0[\s,]+128|var\(--color-pink\))/i;

describe('pink text', () => {
  it('catches a seeded plain pink, not the light pink or a mark', () => {
    expect(
      filesMatching(
        [
          seed('a.tsx', "const TONE = { pink: 'font-medium text-pink' };"),
          seed('b.tsx', "'bg-[rgb(255_0_128/0.07)] [&_.sn]:text-pink'"),
          seed('c.tsx', "cn('text-caption', 'text-pink/80')"),
          seed('d.css', '.x { color: var(--color-pink); }'),
          seed('e.tsx', "'text-pink-light bg-pink from-pink'"),
          seed('f.css', '.x { background-color: var(--color-pink); }'),
          seed('g.tsx', '// the date in text-pink'),
          seed('h.tsx', "'text-[#FF0080]'"),
          seed('i.tsx', "'text-[rgb(255_0_128/0.9)]'"),
          seed('j.tsx', "'text-(--color-pink)'"),
          seed('k.css', '.x { color: #ff0080; }'),
          seed('l.css', '.x { color: rgb(255 0 128 / 0.8); }'),
          seed('m.css', '.x { background-color: #ff0080; }'),
          seed('n.tsx', "'bg-[rgb(255_0_128/0.18)] text-(--color-pink-light)'"),
        ],
        PLAIN_PINK_TEXT,
      ),
    ).toEqual([
      'a.tsx',
      'b.tsx',
      'c.tsx',
      'd.css',
      'h.tsx',
      'i.tsx',
      'j.tsx',
      'k.css',
      'l.css',
    ]);
  });

  it('is the light pink everywhere text is drawn', () => {
    expect(
      filesMatching(SOURCES, PLAIN_PINK_TEXT, PLAIN_PINK_TEXT_SETTERS),
      'Pink text is text-pink-light: plain pink is under 4.5:1 (WCAG AA) for small text on the page and on cards',
    ).toEqual([]);
  });
});
