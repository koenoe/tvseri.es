/**
 * Generates src/components/ui/icon/glyphs.tsx from the SVGs in
 * apps/web/design/icons (one file per glyph, 24-unit viewBox), formatted with
 * Biome. glyphs.tsx is only ever this script's output: a change to a drawing,
 * a toggle's "on" drawing (FILLED), a skipped file (SKIP) or a doc comment
 * (COMMENTS) is made here or in the SVGs, then:
 *
 *   node apps/web/scripts/generate-icons.mjs
 *
 * test/generate-icons.test.ts fails when the committed file differs from `render()`.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '../../..');
const source = path.join(root, 'apps/web/design/icons');
export const target = path.join(
  root,
  'apps/web/src/components/ui/icon/glyphs.tsx',
);

// Drawings in the design set that no screen uses yet: exporting them would
// trip knip's unused-export check.
const SKIP = new Set(['pause']);

// The doc comment above a glyph, keyed by its file; a line break starts a
// new line of a block comment.
const COMMENTS = {
  binge:
    'Fast-forward: a season all at once; filled while waiting for it (B latched)',
  instagram:
    "Brand marks, drawn as line icons: a person's socials (web and app)",
  library:
    'Books on a shelf, one leaning: the Library tab (the iOS app\'s books.vertical); the TV stays "a series"',
  'list-order': 'A numbered list: an order the member set',
  pending:
    "The pending ring spins inside its own drawing, so the svg's transform\nstays free for an icon swap's scale (`IconSwap`)",
  rule: 'A line picked by a rule ("Our curated list, in order"): three lines, shortening',
  ruler: "A measure (Genre's widths follow the number of series)",
  stop: "Stopped (the Remote's Q, the Stopped shelf and its tiles): a square in a\ncircle; filled, the square is solid (Q latched)",
};

// The "on" drawing of a toggle, keyed by its outline file.
const FILLED = {
  binge: 'binge-filled',
  bookmark: 'bookmark-filled',
  eye: 'eye-filled',
  heart: 'heart-filled',
  star: 'star-filled',
  stop: 'stop-filled',
  'user-plus': 'user-check',
};
const filledFiles = new Set(Object.values(FILLED));
// user-check is also a glyph of its own (the followers count).
filledFiles.delete('user-check');

const camel = (name) => name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const jsxAttr = (name) =>
  ({
    class: 'className',
    'fill-rule': 'fillRule',
    'stroke-width': 'strokeWidth',
  })[name] ?? name;

// path, circle and rect, optionally inside a <g>: the eye is a 512-unit
// drawing set on this grid by its group's transform (filled: no stroke, so
// the ring between lid and pupil stays open at every size; outline: the
// lid's edge stroked at 40, the set's 1.7 on this grid)
const ELEMENT = /<(path|circle|rect)([^>]*?)\/>|<g([^>]*)>|<\/g>/g;

const props = (attrs) =>
  [...attrs.matchAll(/([a-z-]+)="([^"]*)"/g)]
    .map(([, name, value]) => `${jsxAttr(name)}="${value}"`)
    .join(' ');

function children(file) {
  const svg = readFileSync(path.join(source, `${file}.svg`), 'utf8').trim();
  const inner = svg
    .replace(/^<svg[^>]*>/, '')
    .replace(/<\/svg>$/, '')
    .replace(/><\/(path|circle|rect)>/g, '/>');
  const elements = [...inner.matchAll(ELEMENT)];
  const rebuilt = elements.map((m) => m[0]).join('');
  if (rebuilt !== inner) {
    throw new Error(`${file}.svg has markup the generator doesn't handle`);
  }
  const jsx = elements.map(([match, tag, attrs, groupAttrs]) => {
    if (match === '</g>') {
      return '</g>';
    }
    if (groupAttrs !== undefined) {
      return `<g ${props(groupAttrs)}>`;
    }
    return `<${tag} ${props(attrs)} />`;
  });
  let depth = 0;
  let roots = 0;
  for (const element of jsx) {
    if (element === '</g>') {
      depth -= 1;
      continue;
    }
    if (depth === 0) {
      roots += 1;
    }
    if (element.startsWith('<g ')) {
      depth += 1;
    }
  }
  return roots === 1 ? jsx.join('') : `<>${jsx.join('')}</>`;
}

const docComment = (text) =>
  text.includes('\n')
    ? `/**\n${text
        .split('\n')
        .map((line) => ` * ${line}`)
        .join('\n')}\n */\n`
    : `/** ${text} */\n`;

const formatWithBiome = (code) =>
  execFileSync(
    path.join(root, 'node_modules/.bin/biome'),
    ['check', '--write', `--stdin-file-path=${target}`],
    { cwd: root, encoding: 'utf8', input: code },
  );

/** The glyph names, in the order glyphs.tsx exports them */
function glyphFiles() {
  return readdirSync(source)
    .filter((file) => file.endsWith('.svg'))
    .map((file) => file.slice(0, -4))
    .filter((file) => !filledFiles.has(file) && !SKIP.has(file))
    .sort();
}

/** The whole of glyphs.tsx, formatted the way the repo's Biome writes it */
export function render() {
  const body = glyphFiles()
    .map((file) => {
      const filled = FILLED[file];
      const type = filled ? 'ToggleGlyph' : 'Glyph';
      const parts = [`outline: ${children(file)},`];
      if (filled) {
        parts.push(`filled: ${children(filled)},`);
      }
      const comment = COMMENTS[file] ? docComment(COMMENTS[file]) : '';
      return `${comment}export const ${camel(file)}Glyph: ${type} = { ${parts.join(' ')} };`;
    })
    .join('\n\n');

  return formatWithBiome(
    `// Generated by apps/web/scripts/generate-icons.mjs from
// apps/web/design/icons. Don't edit by hand: re-sync the SVGs and
// re-run the script.

import type { Glyph, ToggleGlyph } from './types';

${body}
`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  writeFileSync(target, render());
  console.log(`glyphs written to ${path.relative(root, target)}`);
}
