import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import {
  compareEpisodes,
  episodeCode,
  MAX_SEASON_NUMBER,
  parseEpisodeCode,
  seasonCode,
  shortCode,
} from './episode-code';
import {
  EpisodeRefSchema,
  MarkScopeInputSchema,
  UnmarkScopeInputSchema,
} from './marking';
import { EpisodeCodeSchema, UpdateSeriesPrefsSchema } from './series-prefs';
import {
  DeleteWatchedItemBatchSchema,
  EpisodeForWatchedSchema,
} from './watched';

describe('shortCode', () => {
  it('is the episode part on its own', () => {
    expect(shortCode(5)).toBe('E05');
    expect(shortCode(12)).toBe('E12');
  });
});

describe('seasonCode', () => {
  it('zero-pads the season', () => {
    expect(seasonCode(3)).toBe('S03');
    expect(seasonCode(12)).toBe('S12');
  });
});

describe('episode codes as storage keys', () => {
  // The format stored records are keyed by: it must never change
  const storedKey = (season: number, episode: number) =>
    `S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}`;

  it('is byte-identical to the stored format', () => {
    for (let season = 0; season <= 120; season += 1) {
      for (let episode = 0; episode <= 1200; episode += 7) {
        expect(
          episodeCode({ episodeNumber: episode, seasonNumber: season }),
        ).toBe(storedKey(season, episode));
      }
    }
    expect(episodeCode({ episodeNumber: 5, seasonNumber: 2 })).toBe('S02E05');
    expect(episodeCode({ episodeNumber: 1000, seasonNumber: 100 })).toBe(
      'S100E1000',
    );
  });

  it('round-trips through parseEpisodeCode', () => {
    expect(parseEpisodeCode('S02E05')).toEqual({
      episodeNumber: 5,
      seasonNumber: 2,
    });
    expect(parseEpisodeCode('nope')).toBeNull();
  });

  it('normalises every spelling of one episode to one key', () => {
    for (const input of ['S02E05', 's2e5', 'S002E005']) {
      expect(v.parse(EpisodeCodeSchema, input)).toBe('S02E05');
    }
    expect(v.safeParse(EpisodeCodeSchema, 'S2').success).toBe(false);
  });

  // Anything else would be stored under a key no episode has
  it.each([
    '',
    'S2',
    'E05',
    'S02E',
    'S02 E05',
    ' S02E05',
    'S02E05x',
    'S-1E05',
    'S1.5E05',
    'S12345E05',
    'S02E12345',
  ])('refuses %j', (input) => {
    expect(v.safeParse(EpisodeCodeSchema, input).success).toBe(false);
    expect(parseEpisodeCode(input)).toBeNull();
  });
});

// TMDB numbers some shows' seasons by year (`/tv/82346/season/2014`)
describe('a season numbered by year', () => {
  const ref = { episodeNumber: 1, seasonNumber: 2014 };

  it('has a code that parses back', () => {
    expect(episodeCode(ref)).toBe('S2014E01');
    expect(parseEpisodeCode('S2014E01')).toEqual(ref);
    expect(v.parse(EpisodeCodeSchema, 's2014e1')).toBe('S2014E01');
  });

  it('is taken by every marking, watched and wait-for-the-season input, up to four digits', () => {
    const tvSeries = { id: 1, posterPath: '', slug: 's', title: 'S' };
    const episode = {
      airDate: '2014-01-01',
      episodeNumber: 1,
      runtime: 30,
      seasonNumber: 2014,
      stillPath: null,
      title: 'E',
    };
    const inputs = (seasonNumber: number) => [
      v.safeParse(EpisodeRefSchema, { ...ref, seasonNumber }),
      v.safeParse(MarkScopeInputSchema, {
        seasonNumber,
        seriesId: 1,
        when: { kind: 'now' },
      }),
      v.safeParse(UnmarkScopeInputSchema, { seasonNumber, seriesId: 1 }),
      v.safeParse(EpisodeForWatchedSchema, { ...episode, seasonNumber }),
      v.safeParse(DeleteWatchedItemBatchSchema, [
        { episodeNumber: 1, seasonNumber, tvSeries, userId: 'u' },
      ]),
      v.safeParse(UpdateSeriesPrefsSchema, { waitSeason: seasonNumber }),
    ];

    expect(inputs(2014).map((result) => result.success)).toEqual(
      Array(6).fill(true),
    );
    expect(
      inputs(MAX_SEASON_NUMBER + 1).map((result) => result.success),
    ).toEqual(Array(6).fill(false));
  });
});

describe('compareEpisodes', () => {
  it('orders by season, then by episode', () => {
    const ref = (seasonNumber: number, episodeNumber: number) => ({
      episodeNumber,
      seasonNumber,
    });
    expect([ref(2, 1), ref(1, 10), ref(1, 2)].sort(compareEpisodes)).toEqual([
      ref(1, 2),
      ref(1, 10),
      ref(2, 1),
    ]);
  });
});
