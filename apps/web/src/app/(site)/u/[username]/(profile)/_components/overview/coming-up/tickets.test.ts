import type { ComingUpItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { liveComingUp, nothingAhead } from './tickets';

const item = (over: Partial<ComingUpItem>): ComingUpItem => ({
  date: '2026-11-11',
  daysToGo: 2,
  episode: 1,
  kind: 'season-premiere',
  onWatchlist: false,
  posterImage: '',
  provider: null,
  release: 'weekly',
  season: 3,
  seriesId: 1,
  slug: 'x',
  title: 'X',
  ...over,
});

describe('nothingAhead', () => {
  const waiting = {
    items: [
      {
        nextSeason: 2,
        posterImage: '',
        seriesId: 9,
        slug: 'y',
        state: 'renewed' as const,
        title: 'Y',
      },
    ],
  };
  const none = { items: [] };

  it('is nothing ahead only with no ticket, no later date and no show waiting', () => {
    expect(nothingAhead({ comingUp: [], datedLater: false }, none)).toBe(true);
  });

  it('is something ahead when only a date past the 30 days is on the calendar', () => {
    expect(nothingAhead({ comingUp: [], datedLater: true }, none)).toBe(false);
  });

  it('is something ahead with a ticket or a show waiting for a date', () => {
    expect(
      nothingAhead({ comingUp: [item({})], datedLater: false }, none),
    ).toBe(false);
    expect(nothingAhead({ comingUp: [], datedLater: false }, waiting)).toBe(
      false,
    );
  });
});

describe('liveComingUp: B in this tab', () => {
  const TODAY = '2026-12-02';
  const BINGE = { count: 10, date: '2026-12-18', season: 4 };
  const WAIT = { at: 1, season: 4, until: '2026-12-18' };
  const weekly = item({
    date: '2026-12-04',
    daysToGo: 2,
    episode: 8,
    kind: 'episode',
    season: 4,
    seriesId: 7,
    title: 'Tulsa King',
  });
  const other = item({ date: '2026-12-06', daysToGo: 4, seriesId: 2 });

  it('swaps the weekly ticket for the binge day’s, in date order', () => {
    const live = liveComingUp([weekly, other], TODAY, (id) =>
      id === 7 ? { binge: BINGE, held: WAIT } : null,
    );
    expect(live.map((ticket) => [ticket.seriesId, ticket.date])).toEqual([
      [2, '2026-12-06'],
      [7, '2026-12-18'],
    ]);
    expect(live[1]).toMatchObject({
      daysToGo: 16,
      episode: 10,
      kind: 'season-finale',
      waiting: { count: 10 },
    });
  });

  it('drops it while the binge day is past 30 days or not dated', () => {
    const far = { ...BINGE, date: '2027-02-01' };
    expect(
      liveComingUp([weekly], TODAY, () => ({ binge: far, held: WAIT })),
    ).toEqual([]);
    const undated = { ...BINGE, date: null };
    expect(
      liveComingUp([weekly], TODAY, () => ({ binge: undated, held: WAIT })),
    ).toEqual([]);
  });

  it('keeps the server’s tickets as they are without a wait made here', () => {
    expect(liveComingUp([weekly, other], TODAY, () => null)).toEqual([
      weekly,
      other,
    ]);
  });

  it('a waiting ticket the tab stopped waiting for leaves (B again)', () => {
    const waiting = {
      ...weekly,
      date: '2026-12-18',
      kind: 'season-finale' as const,
      waiting: { count: 10 },
    };
    expect(
      liveComingUp([waiting], TODAY, () => ({ binge: BINGE, held: null })),
    ).toEqual([]);
  });
});
