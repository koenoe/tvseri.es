import type { HeldLaterItem, WaitingForItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { laterRows } from './later';

// Wed Dec 2, 2026, noon UTC (the board's day)
const NOW = Date.parse('2026-12-02T12:00:00Z');
const DAY = 86_400_000;

const finished = (over: Partial<WaitingForItem> = {}): WaitingForItem => ({
  daysToGo: 44,
  finishedAt: Date.parse('2026-03-20T00:00:00Z'),
  nextDate: '2027-01-15',
  nextEpisode: 1,
  nextSeason: 5,
  posterImage: '',
  seriesId: 1,
  slug: 'mayor',
  state: 'dated',
  title: 'Mayor of Kingstown',
  ...over,
});

const held = (over: Partial<HeldLaterItem> = {}): HeldLaterItem => ({
  count: 8,
  date: '2027-03-05',
  posterImage: '',
  season: 5,
  seriesId: 1,
  since: NOW - DAY,
  slug: 'mayor',
  starts: '2027-01-15',
  title: 'Mayor of Kingstown',
  ...over,
});

describe('laterRows', () => {
  it('a finished show coming back: pink, the season and its date, when it was finished', () => {
    const [row] = laterRows([finished()], [], NOW);
    expect(row).toMatchObject({
      aside: { glyph: false, text: 'Finished Mar 20' },
      lead: { glyph: false, text: 'S05 · Jan 15, 2027' },
      toGo: '44 days to go',
      tone: 'pink',
    });
  });

  it('a held season past the window counts to its binge day and says when it starts', () => {
    const [row] = laterRows([], [held()], NOW);
    expect(row).toMatchObject({
      aside: { glyph: false, text: 'Starts Jan 15' },
      lead: { glyph: true, text: 'Waiting · all 8 out Mar 5, 2027' },
      toGo: '93 days to go',
      tone: 'cyan',
    });
  });

  it('a held season with no end date counts to its premiere', () => {
    const pitt = held({
      count: 15,
      date: null,
      season: 3,
      starts: '2027-01-07',
      title: 'The Pitt',
    });
    const [row] = laterRows([], [pitt], NOW);
    expect(row).toMatchObject({
      aside: { glyph: true, text: 'All out: no date yet' },
      lead: { glyph: false, text: 'S03 · starts Jan 7, 2027' },
      toGo: '36 days to go',
    });
  });

  it('a held season airing with no end date has nothing to count to', () => {
    const [row] = laterRows([], [held({ date: null, starts: undefined })], NOW);
    expect(row).toMatchObject({
      aside: null,
      dated: false,
      lead: { glyph: true, text: 'All out: no date yet' },
      toGo: null,
    });
  });

  it('the line runs from finishing (or choosing to wait) to the day it counts to, filled to today', () => {
    const since = Date.parse('2026-11-02T12:00:00Z');
    const [row] = laterRows(
      [],
      [held({ date: '2027-01-01', since, starts: undefined })],
      NOW,
    );
    // 30 of the 60 days
    expect(row?.at).toBeCloseTo(50, 0);
  });

  it('finished and held rows by date, the undated last; a show once', () => {
    const rows = laterRows(
      [
        finished({ nextDate: '2027-02-01', seriesId: 2 }),
        finished({ nextDate: '2027-01-10', seriesId: 3 }),
        finished({ seriesId: 5, state: 'renewed' }),
      ],
      [
        held({ date: null, seriesId: 4, starts: undefined }),
        held({ date: '2027-01-20', seriesId: 1, starts: undefined }),
      ],
      NOW,
    );
    expect(rows.map((row) => row.seriesId)).toEqual([3, 1, 2, 4]);
  });
});
