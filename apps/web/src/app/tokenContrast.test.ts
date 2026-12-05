import { readFileSync } from 'node:fs';
import path from 'node:path';

import { contrastRatio, hexChannels, type Rgb } from '@tvseri.es/utils';
import { describe, expect, it } from 'vitest';

/**
 * The accent tokens in `globals.css` against the fixed grounds they are drawn
 * on. WCAG AA: 4.5:1 for small text, 3:1 for large text and marks. The
 * artwork grounds (a series page, Home's spotlight) vary and are held to
 * white/60 only, by the API's `groundColor`: on the brightest of them light
 * pink falls under AA, accepted for now (see `--color-pink-light`).
 */

const CSS = readFileSync(path.join(import.meta.dirname, 'globals.css'), 'utf8');

const CAREER_CSS = readFileSync(
  path.join(
    import.meta.dirname,
    '(site)/person/[id]/[[...slug]]/_components/career/career.module.css',
  ),
  'utf8',
);

const token = (name: string): Rgb => {
  const value = CSS.match(
    new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6});`),
  )?.[1];
  if (!value) {
    throw new Error(`--color-${name} is not a six-digit hex in globals.css`);
  }
  return hexChannels(value);
};

const WHITE: Rgb = [255, 255, 255];

/** `colour` at `alpha` over `ground`, as the eye sees it */
const over = (colour: Rgb, alpha: number, ground: Rgb): Rgb =>
  colour.map(
    (channel, at) => channel * alpha + (ground[at] ?? 0) * (1 - alpha),
  ) as unknown as Rgb;

const BLACK: Rgb = [0, 0, 0];
const GROUND = token('ground');
const PINK = token('pink');
const CARD = over(WHITE, 0.05, GROUND);
/** A profile lane (`bg-black/22`) */
const LANE = over(BLACK, 0.22, GROUND);

const GROUNDS: ReadonlyArray<readonly [string, Rgb]> = [
  ['the page ground', GROUND],
  ['a panel set into it (ground-deep)', token('ground-deep')],
  ['a card (white/5 on the ground)', CARD],
  // the tightest stacks pink text sits on
  ["Premieres' stub (pink/7 on a card)", over(PINK, 0.07, CARD)],
  [
    "a premiere ticket's stub on hover (pink/7 on white/8 on a lane)",
    over(PINK, 0.07, over(WHITE, 0.08, LANE)),
  ],
  [
    "the season panel's selected row (white/9 on the ground 75% to black)",
    over(WHITE, 0.09, over(BLACK, 0.25, GROUND)),
  ],
];

const AA_TEXT = 4.5;
const AA_MARK = 3;

describe('pink', () => {
  it.each(GROUNDS)('pink-light reads as small text on %s', (_, ground) => {
    expect(contrastRatio(token('pink-light'), ground)).toBeGreaterThanOrEqual(
      AA_TEXT,
    );
  });

  it.each(GROUNDS)('plain pink is a mark on %s', (_, ground) => {
    expect(contrastRatio(PINK, ground)).toBeGreaterThanOrEqual(AA_MARK);
  });

  // why text takes pink-light (`sourceRules.test.ts`, "pink text"): should
  // plain pink ever read on the ground, that rule can go
  it('plain pink is under AA for small text on the page ground', () => {
    expect(contrastRatio(PINK, GROUND)).toBeLessThan(AA_TEXT);
  });
});

describe("a chart's faded rows (Career, Stats' Year in shows)", () => {
  const fade = Number(CSS.match(/--row-fade:\s*([\d.]+);/)?.[1]);

  // the rows beside a hot one fade as a group: each text's alpha times the
  // fade, on the lane both charts sit on
  it.each([
    ['white/60', 0.6],
    ['white/80', 0.8],
  ] as const)('keep %s at 4.5:1 on the lane', (_, alpha) => {
    expect(fade).toBeGreaterThan(0);
    expect(
      contrastRatio(over(WHITE, alpha * fade, LANE), LANE),
    ).toBeGreaterThanOrEqual(AA_TEXT);
  });

  // faded, the light pink is under AA, so Career turns it white/60
  it("turn Career's pink white/60 while faded", () => {
    expect(
      contrastRatio(over(token('pink-light'), fade, LANE), LANE),
    ).toBeLessThan(AA_TEXT);
    const fadedPink = CAREER_CSS.match(
      /\.row:not\([^)]*\)\s*\.pink\s*\{\s*color:\s*rgb\(255 255 255 \/ 0\.6\);/g,
    );
    // keyboard or tap, and hover
    expect(fadedPink).toHaveLength(2);
  });
});
