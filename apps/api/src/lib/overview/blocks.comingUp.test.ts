import type {
  SeriesFacts,
  WaitingFor,
  WaitingForItem,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { buildComingUp, waitingForLater } from './blocks';
import { day, ep, facts, NOW, state } from './blocks.fixtures';

describe('Coming up', () => {
  const source = (overrides: Partial<SeriesFacts>, onWatchlist = false) => ({
    onWatchlist,
    state: state({ facts: facts(overrides) }),
  });

  it('makes tickets for the next 30 days: premiere, episode, finale', () => {
    const tickets = buildComingUp(
      [
        source({ id: 1, nextEpisodeToAir: ep(3, 1, day(6)) }, true),
        source({ id: 2, nextEpisodeToAir: ep(2, 3, day(2)) }),
        source({ id: 3, nextEpisodeToAir: ep(2, 8, day(20)) }),
        source({ id: 4, nextEpisodeToAir: ep(3, 1, day(31)) }),
        source({ id: 5, nextEpisodeToAir: null }),
      ],
      NOW,
    );

    expect(
      tickets.map((ticket) => [
        ticket.seriesId,
        ticket.kind,
        ticket.daysToGo,
        ticket.onWatchlist,
      ]),
    ).toEqual([
      [2, 'episode', 2, false],
      [1, 'season-premiere', 6, true],
      [3, 'season-finale', 20, false],
    ]);
  });

  it('lists a show once', () => {
    const twice = [
      source({ id: 1, nextEpisodeToAir: ep(2, 3, day(2)) }),
      source({ id: 1, nextEpisodeToAir: ep(2, 3, day(2)) }, true),
    ];

    expect(buildComingUp(twice, NOW)).toHaveLength(1);
  });
});

describe('waitingForLater', () => {
  const item = (
    seriesId: number,
    extra: Pick<WaitingForItem, 'state'> & Partial<WaitingForItem>,
  ): WaitingForItem => ({
    nextSeason: 2,
    posterImage: '',
    seriesId,
    slug: `s-${seriesId}`,
    title: `Show ${seriesId}`,
    ...extra,
  });

  it('drops returns within 30 days (they are Coming up tickets) and keeps the rest', () => {
    const waiting: WaitingFor = {
      items: [
        item(1, { daysToGo: 10, nextDate: day(10), state: 'dated' }),
        item(2, { daysToGo: 30, nextDate: day(30), state: 'dated' }),
        item(3, { daysToGo: 45, nextDate: day(45), state: 'dated' }),
        item(4, { state: 'renewed' }),
      ],
    };
    const later = waitingForLater(waiting, new Map());
    expect(later.items.map((entry) => entry.seriesId)).toEqual([3, 4]);
  });

  it('drops a show with a season waited for: its binge ticket or held row stands for it, or nothing while undated', () => {
    const waiting: WaitingFor = {
      items: [
        item(3, { daysToGo: 45, nextDate: day(45), state: 'dated' }),
        item(4, { daysToGo: 60, nextDate: day(60), state: 'dated' }),
      ],
    };
    const held = new Map([[3, null]]);
    expect(
      waitingForLater(waiting, held).items.map((entry) => entry.seriesId),
    ).toEqual([4]);
  });
});

// Naruto Shippuden: TMDB numbers on across seasons (S2 = E9…E16 here)
