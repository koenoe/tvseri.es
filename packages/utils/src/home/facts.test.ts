import type { TvSeries } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { factDeck, minutesPerEpisode } from './facts';

const show = (id: number, extra: Partial<TvSeries> = {}) =>
  ({
    firstAirDate: '2008-01-20',
    id,
    lastAirDate: '2013-09-29',
    lastEpisodeToAir: { runtime: 47 },
    numberOfEpisodes: 62,
    status: 'Ended',
    ...extra,
  }) as TvSeries;

/** Running: no years fact */
const running = (id: number) =>
  show(id, { lastAirDate: '', status: 'Returning Series' });

const types = (shows: ReadonlyArray<TvSeries>) =>
  factDeck(shows).map((fact) => fact.type);

describe('factDeck', () => {
  it('four ended shows: every type, neighbours differ, the wrap too', () => {
    expect(types([show(1), show(2), show(3), show(4)])).toEqual([
      'hours',
      'episodes',
      'years',
      'episodes',
    ]);
  });

  it('no years to tell: hours and episodes take turns', () => {
    expect(types([running(1), running(2), running(3), running(4)])).toEqual([
      'hours',
      'episodes',
      'hours',
      'episodes',
    ]);
  });

  it('a years fact needs the show over: cancelled counts, still airing doesn’t', () => {
    const cancelled = show(3, { status: 'Canceled' });
    const airingOut = show(3, {
      nextEpisodeToAir: {
        airDate: '2026-11-27',
      } as TvSeries['nextEpisodeToAir'],
      status: 'Canceled',
    });
    expect(types([show(1), show(2), cancelled])).toEqual([
      'hours',
      'episodes',
      'years',
    ]);
    // the second show tells the years instead, so the circle still closes
    expect(types([show(1), show(2), airingOut])).toEqual([
      'hours',
      'years',
      'episodes',
    ]);
  });

  it('a years fact needs two years or more on air', () => {
    const short = show(1, { firstAirDate: '2012-01-01' });
    expect(types([show(1), show(2), short])).toEqual([
      'hours',
      'years',
      'episodes',
    ]);
  });

  // The wrap (last to first) is best effort: three running shows can't
  // alternate two types round a circle
  it('neighbours never share a type, at any mix of shows', () => {
    const kinds = [show, running];
    for (let size = 2; size <= 4; size++) {
      for (let mix = 0; mix < 2 ** size; mix++) {
        const deck = Array.from({ length: size }, (_, i) =>
          kinds[(mix >> i) & 1]!(i),
        );
        const picked = types(deck);
        picked.slice(1).forEach((type, i) => {
          expect(type).not.toBe(picked[i]);
        });
      }
    }
  });

  it('keeps the values: hours rounded, episodes, years', () => {
    expect(
      factDeck([show(1), show(2), show(3)]).map(({ type, value }) => ({
        type,
        value,
      })),
    ).toEqual([
      { type: 'hours', value: 49 },
      { type: 'episodes', value: 62 },
      { type: 'years', value: 5 },
    ]);
  });

  it('times a show by its episodes’ mean runtime when it is known, not its last episode’s', () => {
    // The Wire: 60 episodes of about 60 minutes, and a 93-minute finale
    const wire = show(1, {
      lastEpisodeToAir: { runtime: 93 },
      numberOfEpisodes: 60,
    } as Partial<TvSeries>);
    const [fact] = factDeck([wire], () => 60);
    expect(fact).toMatchObject({
      episodeRuntime: 60,
      type: 'hours',
      value: 60,
    });
  });

  it('hours are the series facts’ total: its minutes an episode times the episodes give it back', () => {
    // 3,630 minutes over 60 episodes: 60.5 an episode, 61 hours (60.5 h
    // rounds up), where a mean rounded to 60 would say 60
    const wire = show(1, { numberOfEpisodes: 60 } as Partial<TvSeries>);
    const runtime = minutesPerEpisode({
      numberOfEpisodes: 60,
      totalRuntime: 3630,
    });
    expect(runtime).toBe(60.5);
    const [fact] = factDeck([wire], () => runtime);
    expect(fact).toMatchObject({ episodeRuntime: 60.5, value: 61 });
  });

  it('has no minutes an episode without a total or episodes', () => {
    expect(
      minutesPerEpisode({ numberOfEpisodes: 0, totalRuntime: 120 }),
    ).toBeUndefined();
    expect(
      minutesPerEpisode({ numberOfEpisodes: 8, totalRuntime: null }),
    ).toBeUndefined();
    expect(minutesPerEpisode(undefined)).toBeUndefined();
  });

  it('without a known mean, the last episode’s runtime stands in', () => {
    const [fact] = factDeck([show(1)]);
    expect(fact).toMatchObject({ episodeRuntime: 47, value: 49 });
  });

  it('one show, or none', () => {
    expect(types([show(1)])).toEqual(['hours']);
    expect(factDeck([])).toEqual([]);
  });
});
