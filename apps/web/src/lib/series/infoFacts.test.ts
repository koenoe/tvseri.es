import type { Episode, Season } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import {
  airedRange,
  episodesFact,
  informationItems,
  nextSeasonFact,
  runtimeRange,
} from './infoFacts';

describe('Information facts', () => {
  it('writes the aired range, open while the show runs', () => {
    const dates = {
      firstAirDate: '2022-06-23T00:00:00.000Z',
      lastAirDate: '2026-06-25T00:00:00.000Z',
    };
    expect(airedRange({ ...dates, status: 'Ended' })).toBe(
      'Jun 23, 2022 – Jun 25, 2026',
    );
    expect(airedRange({ ...dates, status: 'Returning Series' })).toBe(
      'Jun 23, 2022 – present',
    );
    expect(
      airedRange({ firstAirDate: '', lastAirDate: '', status: 'Ended' }),
    ).toBe('');
  });

  it('keeps the range open while a cancelled show has episodes to air', () => {
    const cancelled = {
      firstAirDate: '2025-01-10T00:00:00.000Z',
      lastAirDate: '2026-11-13T00:00:00.000Z',
      status: 'Canceled' as const,
    };
    expect(
      airedRange({
        ...cancelled,
        nextEpisodeToAir: { airDate: '2026-11-20' } as Episode,
      }),
    ).toBe('Jan 10, 2025 – present');
    expect(airedRange({ ...cancelled, nextEpisodeToAir: null })).toBe(
      'Jan 10, 2025 – Nov 13, 2026',
    );
  });

  it('counts seasons and episodes, and the runtime range', () => {
    expect(
      episodesFact({
        numberOfEpisodes: 47,
        numberOfSeasons: 5,
        status: 'Ended',
      }),
    ).toBe('5 seasons · 47 episodes');
    expect(
      episodesFact({
        numberOfEpisodes: 1,
        numberOfSeasons: 1,
        status: 'Ended',
      }),
    ).toBe('1 season · 1 episode');
    // a listed season that hasn't aired isn't counted (the status names it)
    expect(
      episodesFact({
        numberOfEpisodes: 16,
        numberOfSeasons: 2,
        seasons: [
          { hasAired: true, numberOfAiredEpisodes: 8, seasonNumber: 1 },
          { hasAired: false, numberOfAiredEpisodes: 0, seasonNumber: 2 },
        ] as Season[],
        status: 'Returning Series',
      }),
    ).toBe('1 season · 16 episodes');
    expect(runtimeRange({ 1: [28, 20, 0], 2: [70] })).toBe('20–70 min');
    expect(runtimeRange({ 1: [28, 28] })).toBe('28 min');
    expect(runtimeRange({})).toBe('');
  });
});

describe('nextSeasonFact', () => {
  it('words the estimate, its confidence and its reason (The White Lotus)', () => {
    expect(
      nextSeasonFact({
        estimate: {
          basis: { count: 2, kind: 'gaps', max: 28, min: 16 },
          centre: '2026-12',
          confidence: 'low',
          late: false,
          window: { from: '2027-01', to: '2027-06' },
        },
        season: 4,
      }),
    ).toEqual({
      detail: {
        confidence: 'low',
        reason: 'Low confidence · seasons 16–28 months apart',
      },
      value: 'S04 · probably 2027',
    });
  });

  it('says there is none and why, with the meter empty (Ted Lasso)', () => {
    expect(
      nextSeasonFact({
        estimate: null,
        irregular: { max: 41, min: 11 },
        season: 5,
      }),
    ).toEqual({
      detail: { confidence: null, reason: 'Gaps ran 11 to 41 months' },
      value: 'S05 · no estimate',
    });
  });

  it('gives the date once TMDB has one, with nothing to be sure of', () => {
    expect(nextSeasonFact({ date: '2027-01-28', season: 21 })).toEqual({
      value: 'S21 · Thu Jan 28, 2027',
    });
  });
});

describe('informationItems', () => {
  const series = {
    firstAirDate: '2022-06-23T00:00:00.000Z',
    languages: [
      { code: 'en', englishName: 'English', name: 'English' },
      { code: 'es', englishName: 'Spanish', name: 'Español' },
    ],
    lastAirDate: '2026-06-25T00:00:00.000Z',
    network: { id: 453, logo: '', name: 'Hulu' },
    nextEpisodeToAir: null,
    nextSeason: { date: '2027-01-28', season: 6 },
    numberOfEpisodes: 47,
    numberOfSeasons: 5,
    originalTitle: '',
    originCountry: { code: 'US', name: 'United States' },
    seasons: [],
    status: 'Returning Series' as const,
    type: '',
  } as unknown as Parameters<typeof informationItems>[0];

  it('lists the facts in the page’s order as words, leaving out what is empty', () => {
    expect(informationItems(series, { 1: [28, 34] })).toEqual([
      expect.objectContaining({ label: 'Status', value: 'Returning' }),
      expect.objectContaining({
        label: 'Next season',
        value: 'S06 · Thu Jan 28, 2027',
      }),
      expect.objectContaining({
        label: 'Aired',
        value: 'Jun 23, 2022 – present',
      }),
      expect.objectContaining({
        label: 'Country of origin',
        value: 'United States',
      }),
      expect.objectContaining({
        label: 'Spoken languages',
        value: 'English, Spanish',
      }),
      expect.objectContaining({
        label: 'Episodes',
        value: '5 seasons · 47 episodes · 28–34 min',
      }),
      expect.objectContaining({ label: 'Network', value: 'Hulu' }),
    ]);
  });

  const partsOf = (label: string) =>
    informationItems(series, {}).find((item) => item.label === label)?.parts;

  it('links the country, each spoken language and the network to their landings, as the page does', () => {
    expect(partsOf('Country of origin')).toEqual([
      { href: '/country/us', text: 'United States' },
    ]);
    expect(partsOf('Spoken languages')).toEqual([
      { href: '/language/en', text: 'English' },
      { href: '/language/es', text: 'Spanish' },
    ]);
    expect(partsOf('Network')).toEqual([
      { href: '/network/hulu', text: 'Hulu' },
    ]);
  });

  it('keeps a fact with nothing to link as one plain part, its whole value', () => {
    expect(partsOf('Status')).toEqual([{ href: null, text: 'Returning' }]);
  });

  it('leaves a value without a landing as plain words beside the linked ones', () => {
    const odd = {
      ...series,
      languages: [
        { code: 'xx', englishName: 'No Language', name: '' },
        { code: 'en', englishName: 'English', name: 'English' },
      ],
      network: { id: 999_999, logo: '', name: 'Local TV' },
      originCountry: { code: 'XX', name: 'Nowhere' },
    } as unknown as Parameters<typeof informationItems>[0];
    const parts = (label: string) =>
      informationItems(odd, {}).find((item) => item.label === label)?.parts;
    expect(parts('Spoken languages')).toEqual([
      { href: null, text: 'No Language' },
      { href: '/language/en', text: 'English' },
    ]);
    expect(parts('Country of origin')).toEqual([
      { href: null, text: 'Nowhere' },
    ]);
    expect(parts('Network')).toEqual([{ href: null, text: 'Local TV' }]);
  });
});
