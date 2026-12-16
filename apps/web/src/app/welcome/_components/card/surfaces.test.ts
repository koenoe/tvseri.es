import { contrastRatio, hexChannels, type Rgb } from '@tvseri.es/utils';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import TopPill from '../TopPill';
import {
  PICKER_PANEL,
  TEXT_SCRIM_ALPHA,
  TEXT_SCRIM_PAGE_SHARE,
} from './surfaces';

/**
 * The welcome's words over art, composited layer by layer over the
 * brightest still (white) and the darkest (black), with the brightest page
 * colour the API serves (its `groundColor` rule: white/60 reads at 4.5:1
 * on it, no more). Everything here must read at 4.5:1 (WCAG AA body text).
 */

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const GROUND_DEEP = hexChannels('#161b1c');
const AA = 4.5;

/** `top` at `alpha` (0–1) over `bottom`, channel by channel as sRGB mixes */
const over = (top: Rgb, alpha: number, bottom: Rgb): Rgb =>
  top.map(
    (channel, index) => channel * alpha + (bottom[index] ?? 0) * (1 - alpha),
  ) as unknown as Rgb;

/** White at `alpha` over `ground`, against `ground` */
const whiteAt = (alpha: number, ground: Rgb) =>
  contrastRatio(over(WHITE, alpha, ground), ground);

/**
 * The brightest page colours the API can serve, by hue: each scaled
 * towards black, as `groundColor` does, until white/60 reads at 4.5:1
 */
const BRIGHTEST_PAGES: ReadonlyArray<Rgb> = (
  [
    [255, 255, 255],
    [255, 255, 0],
    [0, 255, 255],
    [255, 0, 255],
    [255, 0, 0],
    [0, 0, 255],
  ] as const
).map((base) => {
  for (let share = 1; share >= 0; share -= 0.01) {
    const ground = base.map((channel) =>
      Math.round(channel * share),
    ) as unknown as Rgb;
    if (whiteAt(0.6, ground) >= AA) {
      return ground;
    }
  }
  return BLACK;
});

const PAGES: ReadonlyArray<Rgb> = [...BRIGHTEST_PAGES, hexChannels('#1c2223')];
const STILLS: ReadonlyArray<Rgb> = [WHITE, BLACK];

/** The text scrim over a still, in a page colour */
const scrimOver = (still: Rgb, page: Rgb) =>
  over(
    over(page, TEXT_SCRIM_PAGE_SHARE / 100, BLACK),
    TEXT_SCRIM_ALPHA / 100,
    still,
  );

/** A class's `bg-ground-deep/NN` as 0–1 */
function groundDeepAlpha(className: string): number {
  const match = className.match(/(?:^|\s)bg-ground-deep\/(\d+)(?:\s|$)/);
  if (!match?.[1]) {
    throw new Error(`no bg-ground-deep/NN in "${className}"`);
  }
  return Number(match[1]) / 100;
}

const worst = (ratios: ReadonlyArray<number>) => Math.min(...ratios);

const everyStillAndPage = (ratio: (still: Rgb, page: Rgb) => number) =>
  worst(STILLS.flatMap((still) => PAGES.map((page) => ratio(still, page))));

describe('the focus card’s words over its still', () => {
  it('the meta line (white/60) reads at 4.5:1 on the text scrim', () => {
    const ratio = everyStillAndPage((still, page) =>
      whiteAt(0.6, scrimOver(still, page)),
    );
    expect(ratio).toBeGreaterThanOrEqual(AA);
  });

  it('the age badge (the row’s white/60, not dimmed again) reads at 4.5:1', () => {
    // it was `opacity-60` inside the white/60 row: 36% white
    const before = everyStillAndPage((still, page) =>
      whiteAt(0.36, scrimOver(still, page)),
    );
    expect(before).toBeLessThan(AA);
    const after = everyStillAndPage((still, page) =>
      whiteAt(0.6, scrimOver(still, page)),
    );
    expect(after).toBeGreaterThanOrEqual(AA);
  });

  it('a picker’s note (white/60) reads at 4.5:1 on its panel, scrim or not', () => {
    const panel = groundDeepAlpha(PICKER_PANEL);
    const onScrim = everyStillAndPage((still, page) =>
      whiteAt(0.6, over(GROUND_DEEP, panel, scrimOver(still, page))),
    );
    const onStillAlone = worst(
      STILLS.map((still) => whiteAt(0.6, over(GROUND_DEEP, panel, still))),
    );
    expect(onScrim).toBeGreaterThanOrEqual(AA);
    expect(onStillAlone).toBeGreaterThanOrEqual(AA);
  });
});

describe('the opening’s rank pill over the sharp art', () => {
  it('its label (white/60) reads at 4.5:1 on its fill over a white still', () => {
    const html = renderToStaticMarkup(
      createElement(TopPill, {
        top: {
          backdrop: '/b.jpg',
          backdropColor: null,
          label: 'Today’s top series',
          seriesId: 1,
          title: 'Severance',
        },
      }),
    );
    const className = html.match(/class="([^"]*)"/)?.[1] ?? '';
    const fill = groundDeepAlpha(className);
    const ratio = worst(
      STILLS.map((still) => whiteAt(0.6, over(GROUND_DEEP, fill, still))),
    );
    expect(ratio).toBeGreaterThanOrEqual(AA);
  });
});
