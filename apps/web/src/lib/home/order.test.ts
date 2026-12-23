import type {
  BecauseYouWatched,
  ComingUpItem,
  MoreGenre,
  StillsPick,
  TvSeries,
  WhatsOnChannel,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { UNAVAILABLE } from '@/lib/cache/unavailable';
import type { ContinueWatchingData } from './order';
import {
  HOME_SLOTS,
  type HomeSection,
  type HomeSectionKind,
  resolveHome,
} from './order';
import type { HomeRows } from './rows';

const show = (id: number) => ({ id, title: `Show ${id}` }) as TvSeries;
const shows = (...ids: ReadonlyArray<number>) => ids.map(show);

const picks = { items: [], source: { id: 1 } } as unknown as BecauseYouWatched;
const season = { series: show(31), stills: [] } as unknown as StillsPick;
const channels = [
  { series: show(81) },
] as unknown as ReadonlyArray<WhatsOnChannel>;
const genre = { genre: { name: 'Drama' }, items: [] } as unknown as MoreGenre;
const upNext = { count: 1, items: [] } as unknown as ContinueWatchingData;
const airing = [{ seriesId: 5 }] as unknown as ReadonlyArray<ComingUpItem>;

/** Every row drawing something */
const FULL = {
  becauseYouWatched: picks,
  bingeWall: [{ key: 'tonight', picks: [] }],
  moreGenre: genre,
  newThisWeek: [{ series: show(61) }],
  pick: shows(30),
  premieres: [{ series: show(71) }],
  spotlight: shows(1),
  stills: { kind: 'stills', pick: season },
  topPicks: shows(2),
  whatsOn: channels,
};

const plan = (rows: Partial<Record<keyof HomeRows, unknown>> = {}) =>
  Object.fromEntries(
    Object.entries({ ...FULL, ...rows }).map(([key, value]) => [
      key,
      value instanceof Promise ? value : Promise.resolve(value),
    ]),
  ) as unknown as HomeRows;

const personal = (
  slots: Partial<{
    continueWatching: unknown;
    thisWeek: unknown;
  }> = {},
) => {
  const values = {
    continueWatching: upNext,
    thisWeek: airing,
    ...slots,
  };
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key,
      value instanceof Promise ? value : Promise.resolve(value),
    ]),
  ) as unknown as Parameters<typeof resolveHome>[1];
};

const kinds = (sections: ReadonlyArray<HomeSection>) =>
  sections.map((section) => section.kind);

/** The rows that scroll sideways: posters or tickets, one after another */
const SCROLLS: ReadonlySet<HomeSectionKind> = new Set([
  'this-week',
  'top-picks',
  'new-this-week',
  'because-you-watched',
  'premieres',
  'more-genre',
]);

describe('the page’s order', () => {
  it('starts with the spotlight and the viewer’s own slots', () => {
    expect(HOME_SLOTS.slice(0, 3)).toEqual([
      'spotlight',
      'continue-watching',
      'this-week',
    ]);
  });

  it.each([
    ['signed in', () => resolveHome(plan(), personal())],
    [
      'signed out',
      () => resolveHome(plan({ becauseYouWatched: null, moreGenre: null })),
    ],
  ])(
    '%s, the picker and What to binge each stand between two scrolling rows',
    async (_, page) => {
      const order = kinds(await page());
      for (const pause of ['pick-one', 'binge-wall'] as const) {
        const at = order.indexOf(pause);
        const around = [order[at - 1], order[at + 1]];
        expect(
          around.every((kind) => kind !== undefined && SCROLLS.has(kind)),
          `${pause} stands between ${around.join(' and ')}`,
        ).toBe(true);
      }
    },
  );
});

describe('resolveHome', () => {
  it('lists every section in the page’s order, each with its row', async () => {
    const sections = await resolveHome(plan(), personal());
    expect(kinds(sections)).toEqual(HOME_SLOTS);
    expect(sections[0]).toEqual({
      data: shows(1),
      kind: 'spotlight',
      slot: 'spotlight',
    });
    expect(sections.find((each) => each.slot === 'stills')).toEqual({
      data: season,
      kind: 'stills',
      slot: 'stills',
    });
    expect(sections.find((each) => each.slot === 'whats-on')).toEqual({
      data: channels,
      kind: 'whats-on',
      slot: 'whats-on',
    });
  });

  it('signed out, the viewer’s own slots and rows are gone', async () => {
    const sections = await resolveHome(
      plan({ becauseYouWatched: null, moreGenre: null }),
    );
    expect(kinds(sections)).toEqual([
      'spotlight',
      'top-picks',
      'pick-one',
      'new-this-week',
      'binge-wall',
      'premieres',
      'stills',
      'whats-on',
    ]);
  });

  it('drops a row with nothing to draw, as the page does', async () => {
    const sections = await resolveHome(
      plan({
        bingeWall: [],
        newThisWeek: [],
        pick: [],
        premieres: [],
        spotlight: [],
        stills: null,
        topPicks: [],
        whatsOn: null,
      }),
      personal({ continueWatching: null, thisWeek: [] }),
    );
    expect(kinds(sections)).toEqual(['because-you-watched', 'more-genre']);
  });

  it('keeps a failed read in its place, as the section’s failed state', async () => {
    const sections = await resolveHome(
      plan({ stills: UNAVAILABLE, whatsOn: UNAVAILABLE }),
    );
    expect(sections.find((each) => each.slot === 'stills')).toEqual({
      data: UNAVAILABLE,
      kind: 'stills',
      slot: 'stills',
    });
    expect(sections.find((each) => each.slot === 'whats-on')).toEqual({
      data: UNAVAILABLE,
      kind: 'whats-on',
      slot: 'whats-on',
    });
  });

  it('a row that throws is its section’s failed state, not the whole answer’s', async () => {
    const sections = await resolveHome(
      plan({ becauseYouWatched: Promise.reject(new Error('down')) }),
      personal({ thisWeek: Promise.reject(new Error('down')) }),
    );
    expect(sections.find((each) => each.slot === 'this-week')?.data).toEqual(
      UNAVAILABLE,
    );
    expect(
      sections.find((each) => each.slot === 'because-you-watched')?.data,
    ).toEqual(UNAVAILABLE);
    expect(kinds(sections)).toEqual(HOME_SLOTS);
  });

  it('names what fills the stills’ slot: the Countdown before a big premiere', async () => {
    const due = [{ series: show(91) }];
    const sections = await resolveHome(
      plan({ stills: { kind: 'countdown', premieres: due } }),
    );
    expect(sections.find((each) => each.slot === 'stills')).toEqual({
      data: due,
      kind: 'countdown',
      slot: 'stills',
    });
  });

  describe('Continue watching’s slot', () => {
    it('is Continue watching', async () => {
      const sections = await resolveHome(plan(), personal());
      expect(sections[1]).toEqual({
        data: upNext,
        kind: 'continue-watching',
        slot: 'continue-watching',
      });
    });

    it('is gone with an empty Up next', async () => {
      const sections = await resolveHome(
        plan(),
        personal({ continueWatching: null }),
      );
      expect(sections.some((each) => each.slot === 'continue-watching')).toBe(
        false,
      );
    });
  });
});
