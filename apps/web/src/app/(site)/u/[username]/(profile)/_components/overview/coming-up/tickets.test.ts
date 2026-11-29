import type { ComingUpItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { nothingAhead } from './tickets';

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
