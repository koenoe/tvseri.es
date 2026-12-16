import type { ComingUpItem, HeldLaterItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { liveComingUp, nothingAhead } from '@/lib/profile/tickets';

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

const HELD: HeldLaterItem = {
  count: 10,
  date: '2027-02-01',
  posterImage: '',
  season: 4,
  seriesId: 7,
  since: 1,
  slug: 'x',
  title: 'Tulsa King',
};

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
    expect(nothingAhead({ comingUp: [], datedLater: false }, none, [])).toBe(
      true,
    );
  });

  it('is something ahead when only a date past the 30 days is on the calendar', () => {
    expect(nothingAhead({ comingUp: [], datedLater: true }, none, [])).toBe(
      false,
    );
  });

  it('is something ahead with a ticket or a show waiting for a date', () => {
    expect(
      nothingAhead({ comingUp: [item({})], datedLater: false }, none, []),
    ).toBe(false);
    expect(nothingAhead({ comingUp: [], datedLater: false }, waiting, [])).toBe(
      false,
    );
  });

  it('is something ahead with a season waited for past the 30 days', () => {
    expect(
      nothingAhead({ comingUp: [], datedLater: false }, none, [HELD]),
    ).toBe(false);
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
    const live = liveComingUp([weekly, other], [], TODAY, (id) =>
      id === 7 ? { binge: BINGE, held: WAIT } : null,
    ).tickets;
    expect(live.map((ticket) => [ticket.seriesId, ticket.date])).toEqual([
      [2, '2026-12-06'],
      [7, '2026-12-18'],
    ]);
    expect(live[1]).toMatchObject({
      allOut: { count: 10, date: '2026-12-18' },
      daysToGo: 16,
      episode: 10,
      kind: 'season-finale',
      waiting: {},
    });
  });

  it('moves it to Later while the binge day is past 30 days', () => {
    const far = { ...BINGE, date: '2027-02-01' };
    expect(
      liveComingUp([weekly], [], TODAY, () => ({ binge: far, held: WAIT })),
    ).toEqual({
      held: [
        {
          count: 10,
          date: '2027-02-01',
          posterImage: '',
          season: 4,
          seriesId: 7,
          since: 1,
          slug: 'x',
          title: 'Tulsa King',
        },
      ],
      tickets: [],
    });
  });

  it('adds no Later row while the binge day is not dated: the ticket just goes', () => {
    const undated = { ...BINGE, date: null };
    expect(
      liveComingUp([weekly], [], TODAY, () => ({ binge: undated, held: WAIT })),
    ).toEqual({ held: [], tickets: [] });
  });

  it('a held premiere past the window says when it starts', () => {
    const premiere = item({ date: '2027-01-07', daysToGo: 36, seriesId: 7 });
    const far = { ...BINGE, date: '2027-03-11', season: 3 };
    const { held } = liveComingUp([premiere], [], TODAY, () => ({
      binge: far,
      held: { ...WAIT, season: 3 },
    }));
    expect(held).toMatchObject([
      { date: '2027-03-11', season: 3, starts: '2027-01-07' },
    ]);
  });

  it('keeps the server’s rows as they are without a wait made here', () => {
    const tickets = [weekly, other];
    const held = [HELD];
    const live = liveComingUp(tickets, held, TODAY, () => null);
    expect(live.tickets).toBe(tickets);
    expect(live.held).toBe(held);
  });

  it('a held row the tab stopped waiting for leaves (B again, Undo)', () => {
    expect(
      liveComingUp([], [HELD], TODAY, () => ({ binge: BINGE, held: null }))
        .held,
    ).toEqual([]);
  });

  it('a waiting ticket the tab stopped waiting for leaves (B again)', () => {
    const waiting = {
      ...weekly,
      date: '2026-12-18',
      kind: 'season-finale' as const,
      waiting: {},
    };
    expect(
      liveComingUp([waiting], [], TODAY, () => ({ binge: BINGE, held: null }))
        .tickets,
    ).toEqual([]);
  });
});
