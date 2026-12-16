import type { HeldLaterItem, WaitingForItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { laterRows } from '@/lib/profile/later';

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
  it('a caught-up series coming back: pink, the season and its date, up to date since when', () => {
    const [row] = laterRows([finished()], [], NOW);
    expect(row).toMatchObject({
      aside: { glyph: false, text: 'Up to date since Mar 20' },
      label:
        'Up to date since Mar 20, S05 · Jan 15, 2027; today 86% of the way',
      lead: { glyph: false, text: 'S05 · Jan 15, 2027' },
      toGo: '44 days to go',
      tone: 'pink',
    });
  });

  it('a held season past the window counts to its binge day and says when it starts', () => {
    const [row] = laterRows([], [held()], NOW);
    expect(row).toMatchObject({
      aside: { glyph: false, text: 'Starts Jan 15' },
      // a phone's row has no room for the season's size (250px at 360)
      lead: {
        glyph: true,
        short: 'Waiting to binge · Mar 5, 2027',
        text: 'Waiting to binge · all 8 out Mar 5, 2027',
      },
      toGo: '93 days to go',
      tone: 'cyan',
    });
  });

  it('caught up in an earlier year: the month and year', () => {
    const [row] = laterRows(
      [finished({ finishedAt: Date.parse('2025-03-20T00:00:00Z') })],
      [],
      NOW,
    );
    expect(row?.aside).toEqual({
      glyph: false,
      text: 'Up to date since Mar 2025',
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

  it('finished and held rows by date; a show once', () => {
    const rows = laterRows(
      [
        finished({ nextDate: '2027-02-01', seriesId: 2 }),
        finished({ nextDate: '2027-01-10', seriesId: 3 }),
        finished({ seriesId: 5, state: 'renewed' }),
      ],
      [
        held({ date: '2027-03-01', seriesId: 4, starts: undefined }),
        held({ date: '2027-01-20', seriesId: 1, starts: undefined }),
      ],
      NOW,
    );
    expect(rows.map((row) => row.seriesId)).toEqual([3, 1, 2, 4]);
  });
});
