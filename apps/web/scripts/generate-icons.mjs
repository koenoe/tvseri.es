/**
 * The icon set's one generator, for both clients, from the SVGs in
 * apps/web/design/icons (one file per glyph, 24-unit viewBox):
 *
 * - the web's src/components/ui/icon/glyphs.tsx, formatted with Biome;
 * - the iOS app's template images (apps/ios/App/Resources/Assets.xcassets/
 *   Glyphs) and their Swift names (apps/ios/App/Kit/Glyph.swift), for the
 *   glyphs listed in IOS_GLYPHS;
 * - the iOS app's brand marks the web draws inline rather than from TMDB
 *   (IOS_MARKS: Plex), each in its own colours from its logo component and
 *   on its tile's ground from appTiles.ts (apps/ios/App/Kit/BrandMark.swift).
 *
 * Those files are only ever this script's output: a change to a drawing, a
 * toggle's "on" drawing (FILLED), a skipped file (SKIP), a doc comment
 * (COMMENTS) or an iOS glyph is made here or in the SVGs, then:
 *
 *   node apps/web/scripts/generate-icons.mjs
 *
 * test/generate-icons.test.ts fails when a committed file differs from
 * `render()` or `renderIos()`.
 */
import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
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
// compass and settings: the iOS app's Discover tab and You's gear (Lucide),
// kept out of the web's set until the web uses them; filter: the iOS
// Library's Filter item (three lines, shortening), likewise; panel-left: the
// iOS Library's panel button open wide.
const SKIP = new Set([
  'compass',
  'filter',
  'layout-grid',
  'panel-left',
  'pause',
  'settings',
]);

// The doc comment above a glyph, keyed by its file; a line break starts a
// new line of a block comment.
const COMMENTS = {
  binge:
    'Fast-forward: a season all at once; filled while waiting for it (B latched)',
  checklist: 'A list with two ticks: entries to review',
  instagram:
    "Brand marks, drawn as line icons: a person's socials (web and app)",
  library:
    'Books on a shelf, one leaning: the Library tab (the iOS app\'s books.vertical); the TV stays "a series"',
  pending:
    "The pending ring spins inside its own drawing, so the svg's transform\nstays free for an icon swap's scale (`IconSwap`)",
  phone: 'A phone held upright: the iPhone app',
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

/** A drawing's elements, inside its svg; throws on markup it doesn't know */
function drawing(file) {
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
  return { elements, inner };
}

function children(file) {
  const { elements } = drawing(file);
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

// The iOS app's glyphs: the drawing (its file here) at the point size the
// Duo boards draw it. A glyph needed at a second size gets a second entry.
// `symbol` is the SF Symbol the app draws for it instead (apps/ios/DESIGN.md,
// Icons), so it gets no image; the tab bar keeps the web's drawing (`tab`).
const IOS_GLYPHS = [
  // Meta lines: year, seasons, genres, a Spotlight rank, a person's role and
  // known-for, a fact's network, as the web's MetaItem at 13 pt.
  ['binge', 13],
  ['calendar', 13, { symbol: 'calendar' }],
  ['clock', 13, { symbol: 'clock' }],
  ['eye', 13, { symbol: 'eye' }],
  ['network', 13],
  ['season', 13, { symbol: 'square.stack.3d.up' }],
  ['skipped', 13],
  ['star', 13, { symbol: 'star.fill' }],
  ['tag', 13, { symbol: 'tag' }],
  ['trending', 13, { symbol: 'chart.line.uptrend.xyaxis' }],
  ['user', 13, { symbol: 'person' }],
  // The Remote's keys (the web's BigKey eye and small keys at 20).
  ['bookmark', 20, { symbol: 'bookmark' }],
  ['eye', 20, { symbol: 'eye' }],
  ['heart', 20, { symbol: 'heart' }],
  ['history', 20, { symbol: 'clock.arrow.circlepath' }],
  // Tabs, the bar's Share, the Library's Filter, Select and Done.
  ['calendar', 22, { symbol: 'calendar' }],
  ['check', 22],
  ['complete', 22],
  ['filter', 22],
  ['home', 22, { symbol: 'house', tab: true }],
  ['layout-grid', 22, { symbol: 'square.grid.2x2', tab: true }],
  ['library', 22, { symbol: 'books.vertical', tab: true }],
  ['panel-left', 22],
  ['search', 22, { symbol: 'magnifyingglass', tab: true }],
  ['settings', 22, { symbol: 'gearshape' }],
  ['share', 22, { symbol: 'square.and.arrow.up' }],
  // The series hero's glass circles: off outlined, on filled.
  ['bookmark', 24, { symbol: 'bookmark' }],
  ['bookmark-filled', 24, { symbol: 'bookmark.fill' }],
  ['eye', 24, { symbol: 'eye' }],
  ['heart', 24, { symbol: 'heart' }],
  ['heart-filled', 24, { symbol: 'heart.fill' }],
  // Home: the Spotlight's rank pill at 12; a row's subtitle at 13; the
  // bordered capsules' Roll again at 16 (the web's Button).
  ['trending', 12, { symbol: 'chart.line.uptrend.xyaxis' }],
  ['variant-burst', 13, { symbol: 'sparkles' }],
  ['variant-dice', 16, { symbol: 'die.face.5' }],
  // The series page: Information's outside links at 13 (the web's external
  // icon); the episode wall's "Show all" fold pill chevron at 15 (FOLD_PILL).
  ['external', 13, { symbol: 'arrow.up.right' }],
  ['chevron-down', 15, { symbol: 'chevron.down' }],
  // Home's controls at the buttons' and the Remote's 16 (labels and chips size
  // them by their text style): shuffle, link, the chevrons and the arrow, a
  // TV.
  ['shuffle', 16, { symbol: 'shuffle' }],
  ['link', 16, { symbol: 'link' }],
  ['chevron-right', 16, { symbol: 'chevron.right' }],
  ['chevron-left', 16, { symbol: 'chevron.left' }],
  ['chevron-down', 16, { symbol: 'chevron.down' }],
  ['arrow-right', 16, { symbol: 'arrow.right' }],
  ['tv', 16, { symbol: 'tv' }],
  // A note's mark and an hourglass at 14 (subheadline); a refresh at 18.
  ['info', 14, { symbol: 'info.circle' }],
  ['variant-hourglass', 14, { symbol: 'hourglass' }],
  ['refresh', 18, { symbol: 'arrow.clockwise' }],
  // The failed state's marks: a block's warning, a row's series disc.
  ['warning', 20],
  ['show', 24],
  // Profile tabs & identity (the web's exact Lucide glyphs):
  ['plus', 12],
  ['user-check', 15],
  ['user-plus', 15],
  ['users', 15],
  ['calendar-days', 18],
  ['history', 18],
  ['library', 18],
  ['stats', 18],
  // Profile overview & subpage glyphs (web Lucide SVGs):
  ['bookmark', 13],
  ['check', 13],
  ['check', 16],
  ['chevron-right', 13],
  ['close', 16],
  ['complete', 13],
  ['complete', 16],
  ['eye', 16],
  ['eye-filled', 16],
  ['flag', 13],
  ['flag', 16],
  ['heart', 13],
  ['heart', 16],
  ['heart-filled', 16],
  ['history', 13],
  ['inbox', 16],
  // Plex's card: the URL field's Show/Hide and Copy, New URL
  ['copy', 16],
  ['eye-off', 16],
  ['on-air', 13],
  // A landing's "Up to date" (the web's MarkSingle).
  ['on-air', 16],
  ['pause-circle', 16],
  ['play', 16],
  ['progress', 13],
  ['ring', 13],
  ['show', 13],
  ['sparkle', 10],
  ['sparkle', 13],
  ['stop', 13],
  ['stop', 16],
  ['users', 13],
  ['users', 16],
  // Settings' rows (the Library menu's row style): each row's mark at 18 in
  // its soft square, Sign out's at 16, the On tvseri.es rows' trailing
  // external mark at 16, and Delete account's capsule at 16.
  ['database', 18],
  ['download-line', 18],
  ['info', 18],
  ['plug', 18],
  ['bell', 18, { symbol: 'bell' }],
  ['share', 18],
  ['shield', 18],
  ['user-round', 18],
  ['log-out', 16],
  ['external', 16],
  ['trash', 16],
  // Settings' Profile and Streaming services: the services' row at 18; the
  // email's lock, a service's grip and its Move menu, and Change region's
  // search, at the buttons' 16.
  ['tv', 18],
  ['lock', 16],
  ['grip', 16],
  ['move-top', 16],
  ['arrow-up', 16],
  ['arrow-down', 16],
  ['move-bottom', 16],
  ['search', 16],
  // Discover: each lens's mark (the web's SECTION_GLYPHS) at 18 in the
  // open-wide panel's rows and at 13 in the pills; the landings' row
  // subtitles and the index's count at 13; Back to Discover at 16.
  ['calendar', 18],
  ['globe', 18],
  ['language', 18],
  ['tag', 18],
  ['variant-building', 18],
  ['variant-hourglass', 18],
  ['globe', 13],
  ['language', 13],
  ['rule', 13],
  // Discover's Genre note from 768: the masonry's scale
  ['ruler', 13],
  ['variant-building', 13],
  ['variant-film-strip', 13],
  ['variant-hourglass', 13],
  ['variant-tv', 13],
  // A language landing's meta from 768: titles as they were written
  ['variant-t', 13],
  // The person page: the header's facts and family lines at 13 (the web's
  // Fact), the Series rows' mic and crew film, Known for's film; the
  // no-photo portrait and face at 24 and 20; the social circles at 14.
  ['pin', 13],
  ['briefcase', 13],
  ['award', 13],
  ['mic', 13],
  ['film', 13],
  ['variant-grid-film', 13],
  ['user', 20],
  ['user', 24],
  ['instagram', 14],
  ['tiktok', 14],
  ['x', 14],
  ['youtube', 14],
];

// Stroke per point size, in viewBox units: the boards' (Guide-Chrome: tabs,
// Search and Account at 22 pt, 1.7; meta at 13, 1.7; the hero's circles at
// 24, 1.8; the rank pill at 12, 1.7; buttons at 16, 2). Bold Text steps it up, as it steps SF Symbols up a weight.
const IOS_STROKE = {
  10: { bold: 2.2, regular: 1.7 },
  12: { bold: 2.2, regular: 1.7 },
  13: { bold: 2.2, regular: 1.7 },
  14: { bold: 2.3, regular: 1.8 },
  15: { bold: 2.4, regular: 1.9 },
  16: { bold: 2.5, regular: 2 },
  18: { bold: 2.3, regular: 1.8 },
  20: { bold: 2.3, regular: 1.8 },
  22: { bold: 2.2, regular: 1.7 },
  24: { bold: 2.3, regular: 1.8 },
};

export const iosCatalog = path.join(
  root,
  'apps/ios/App/Resources/Assets.xcassets/Glyphs',
);
const iosSwift = path.join(root, 'apps/ios/App/Kit/Glyph.swift');
const iosMarksSwift = path.join(root, 'apps/ios/App/Kit/BrandMark.swift');
const brand = path.join(root, 'apps/web/src/components/brand');

/**
 * The brand marks the app draws from the web's own logo components (a
 * service with no TMDB logo to show): the app's name, its component in
 * components/brand/logos and its key in APP_TILES
 */
const IOS_MARKS = [['plex', 'PlexLogo', 'plex']];

/** A logo component's drawing: its viewBox, fill and children, as written */
function markDrawing(component) {
  const tsx = readFileSync(
    path.join(brand, 'logos', `${component}.tsx`),
    'utf8',
  );
  const svg = tsx.match(/<svg([\s\S]*?)>([\s\S]*?)<\/svg>/);
  const viewBox = svg?.[1].match(/viewBox="([^"]+)"/)?.[1];
  const fill = svg?.[1].match(/fill="(#[0-9a-fA-F]{3,8})"/)?.[1];
  const inner = svg?.[2].trim();
  if (!viewBox || !fill || !inner || inner.includes('{')) {
    throw new Error(`${component}: not a plain SVG the app can draw`);
  }
  return { fill, inner, viewBox };
}

/** A tile's ground in APP_TILES (`bg-[#141414]`) */
function markGround(key) {
  const tiles = readFileSync(path.join(brand, 'appTiles.ts'), 'utf8');
  const entry = tiles.match(
    new RegExp(`\\n  ${key}: \\{[\\s\\S]*?\\n  \\}`),
  )?.[0];
  const ground = entry?.match(/ground: 'bg-\[(#[0-9a-fA-F]{6})\]'/)?.[1];
  if (!ground) {
    throw new Error(`appTiles.ts: no plain ground for ${key}`);
  }
  return ground;
}

const iosMarkAsset = (name) => `mark.${name}`;

function iosMarkSvg(component) {
  const { fill, inner, viewBox } = markDrawing(component);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="${viewBox}" fill="${fill}">${inner}</svg>\n`;
}

function iosMarksEnum() {
  const cases = IOS_MARKS.map(
    ([name, component, key]) =>
      `    /// \`${component}.tsx\` on its tile's ${markGround(key)}\n    case ${name}`,
  ).join('\n');
  const assets = IOS_MARKS.map(
    ([name]) => `        case .${name}: "${iosMarkAsset(name)}"`,
  ).join('\n');
  const grounds = IOS_MARKS.map(
    ([name, , key]) => `        case .${name}: "${markGround(key)}"`,
  ).join('\n');
  return `// Generated by apps/web/scripts/generate-icons.mjs from the web's logo
// components (apps/web/src/components/brand). Don't edit by hand: change
// IOS_MARKS there and re-run the script.

import SwiftUI

/// The brand marks the web draws inline, for a service with no logo of its
/// own in the answer: the mark in its colours (an original image, never
/// tinted) and its tile's ground.
enum BrandMark: CaseIterable {
${cases}

    var image: ImageResource {
        ImageResource(name: assetName, bundle: .main)
    }

    /// Its image's name in the asset catalog.
    var assetName: String {
        switch self {
${assets}
        }
    }

    /// The tile's ground, \`#rrggbb\`
    var ground: String {
        switch self {
${grounds}
        }
    }
}
`;
}

const XCODE_INFO = { author: 'xcode', version: 1 };
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

/** One template image: the drawing at its size, black (the tint replaces it) */
function iosSvg(file, size, stroke) {
  const { inner } = drawing(file);
  const body = inner.replaceAll('currentColor', '#000');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>\n`;
}

const iosCase = (file, size) => `${camel(file)}${size}`;
const iosAsset = (file, size, weight) =>
  `glyph.${file}.${size}${weight === 'bold' ? '.bold' : ''}`;

/** A Swift switch's cases: the glyphs that share a value on one of them */
function iosSwitch(value) {
  const groups = Map.groupBy(IOS_GLYPHS, value);
  groups.delete(undefined);
  return [...groups]
    .map(([result, glyphs]) => {
      const names = glyphs.map(([file, size]) => `.${iosCase(file, size)}`);
      return `        case ${names.join(', ')}: ${result}`;
    })
    .join('\n');
}

function iosEnum() {
  const cases = IOS_GLYPHS.map(
    ([file, size]) =>
      `    case ${iosCase(file, size)} = "${iosAsset(file, size)}"`,
  ).join('\n');
  const symbols = iosSwitch(([, , drawn]) => drawn && `"${drawn.symbol}"`);
  const sizes = iosSwitch(([, size]) => size);
  return `// Generated by apps/web/scripts/generate-icons.mjs from
// apps/web/design/icons. Don't edit by hand: change IOS_GLYPHS there and
// re-run the script.

import SwiftUI

/// The web's icons at the boards' sizes, each drawn as the SF Symbol that
/// says the same (\`symbol\`). One without is the web's own line drawing, a
/// template image the tint colours, with a heavier stroke for Bold Text, as
/// SF Symbols step up a weight.
enum Glyph: String, CaseIterable {
${cases}

    var symbol: String? {
        switch self {
${symbols}
        default: nil
        }
    }

    /// The boards' size, in points.
    var pointSize: CGFloat {
        switch self {
${sizes}
        }
    }

    /// The drawing for the reader's legibility weight: only a glyph with no
    /// \`symbol\`, or a tab's, has one.
    func image(bold: Bool) -> ImageResource {
        ImageResource(name: assetName(bold: bold), bundle: .main)
    }

    /// Its image's name in the asset catalog.
    func assetName(bold: Bool) -> String {
        bold ? "\\(rawValue).bold" : rawValue
    }
}
`;
}

/** Every iOS file, by its path from the repo root */
export function renderIos() {
  const files = new Map();
  const catalog = path.relative(root, iosCatalog);
  files.set(`${catalog}/Contents.json`, json({ info: XCODE_INFO }));
  for (const [file, size] of IOS_GLYPHS.filter(
    ([, , drawn]) => !drawn || drawn.tab,
  )) {
    for (const weight of ['regular', 'bold']) {
      const set = `${catalog}/${iosAsset(file, size, weight)}.imageset`;
      files.set(
        `${set}/Contents.json`,
        json({
          images: [{ filename: 'glyph.svg', idiom: 'universal' }],
          info: XCODE_INFO,
          properties: {
            'preserves-vector-representation': true,
            'template-rendering-intent': 'template',
          },
        }),
      );
      files.set(
        `${set}/glyph.svg`,
        iosSvg(file, size, IOS_STROKE[size][weight]),
      );
    }
  }
  files.set(path.relative(root, iosSwift), iosEnum());
  for (const [name, component] of IOS_MARKS) {
    const set = `${catalog}/${iosMarkAsset(name)}.imageset`;
    files.set(
      `${set}/Contents.json`,
      json({
        images: [{ filename: 'mark.svg', idiom: 'universal' }],
        info: XCODE_INFO,
        properties: {
          'preserves-vector-representation': true,
          'template-rendering-intent': 'original',
        },
      }),
    );
    files.set(`${set}/mark.svg`, iosMarkSvg(component));
  }
  files.set(path.relative(root, iosMarksSwift), iosMarksEnum());
  return files;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  writeFileSync(target, render());
  console.log(`glyphs written to ${path.relative(root, target)}`);
  // The catalog folder holds only what this run writes: a glyph dropped from
  // IOS_GLYPHS leaves no image behind.
  rmSync(iosCatalog, { force: true, recursive: true });
  for (const [file, content] of renderIos()) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), content);
  }
  console.log(`iOS glyphs written to ${path.relative(root, iosCatalog)}`);
}
