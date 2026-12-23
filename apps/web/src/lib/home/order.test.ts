import type {
  BecauseYouWatched,
  ComingUpItem,
  Feature,
  MoreGenre,
  Toy,
  TvSeries,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { UNAVAILABLE } from '@/lib/cache/unavailable';
import type { ContinueWatchingData } from './order';
import { HOME_SLOTS, type HomeSection, resolveHome } from './order';
import type { HomeRows } from './rows';

const show = (id: number) => ({ id, title: `Show ${id}` }) as TvSeries;
const shows = (...ids: ReadonlyArray<number>) => ids.map(show);

const picks = { items: [], source: { id: 1 } } as unknown as BecauseYouWatched;
const archive = { kind: 'archive', series: show(31) } as unknown as Feature;
const versus = { kind: 'versus', pairs: [] } as unknown as Toy;
const genre = { genre: { name: 'Drama' }, items: [] } as unknown as MoreGenre;
const upNext = { count: 1, items: [] } as unknown as ContinueWatchingData;
const airing = [{ seriesId: 5 }] as unknown as ReadonlyArray<ComingUpItem>;

/** Every row drawing something, signed in on an If you liked day off */
const FULL = {
  becauseYouWatched: picks,
  bingeWall: [{ key: 'tonight', picks: [] }],
  feature: archive,
  hiddenGems: shows(41),
  moreGenre: genre,
  newThisWeek: [{ series: show(61) }],
  pick: shows(30),
  premieres: [{ series: show(71) }],
  spotlight: shows(1),
  topPicks: shows(2),
  toy: { kind: 'toy', toy: versus },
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

describe('HOME_SLOTS', () => {
  it('is the page order: the spotlight, the viewer’s own slots, then the rows (What to binge and Because you watched above Hidden gems, though they claim after it)', () => {
    expect(HOME_SLOTS).toEqual([
      'spotlight',
      'continue-watching',
      'this-week',
      'top-picks',
      'pick-one',
      'binge-wall',
      'because-you-watched',
      'hidden-gems',
      'feature',
      'new-this-week',
      'premieres',
      'toy',
      'more-genre',
    ]);
  });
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
    expect(sections.find((each) => each.slot === 'feature')).toEqual({
      data: archive,
      kind: 'feature',
      slot: 'feature',
    });
    expect(sections.find((each) => each.slot === 'toy')).toEqual({
      data: versus,
      kind: 'toy',
      slot: 'toy',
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
      'binge-wall',
      'hidden-gems',
      'feature',
      'new-this-week',
      'premieres',
      'toy',
    ]);
  });

  it('drops a row with nothing to draw, as the page does', async () => {
    const sections = await resolveHome(
      plan({
        bingeWall: [],
        feature: null,
        hiddenGems: [],
        newThisWeek: [],
        pick: [],
        premieres: [],
        spotlight: [],
        topPicks: [],
        toy: null,
      }),
      personal({ continueWatching: null, thisWeek: [] }),
    );
    expect(kinds(sections)).toEqual(['because-you-watched', 'more-genre']);
  });

  it('keeps a failed read in its place, as the section’s failed state', async () => {
    const sections = await resolveHome(
      plan({ hiddenGems: UNAVAILABLE, toy: UNAVAILABLE }),
    );
    expect(sections.find((each) => each.slot === 'hidden-gems')).toEqual({
      data: UNAVAILABLE,
      kind: 'hidden-gems',
      slot: 'hidden-gems',
    });
    expect(sections.find((each) => each.slot === 'toy')).toEqual({
      data: UNAVAILABLE,
      kind: 'toy',
      slot: 'toy',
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

  it('names what fills the toy slot: If you liked X on its days', async () => {
    const sections = await resolveHome(
      plan({ toy: { data: picks, kind: 'if-you-liked' } }),
    );
    expect(sections.find((each) => each.slot === 'toy')).toEqual({
      data: picks,
      kind: 'if-you-liked',
      slot: 'toy',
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
