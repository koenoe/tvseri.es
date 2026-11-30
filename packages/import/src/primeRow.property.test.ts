import type { Episode, Season, TvSeries } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { type Catalog, createEpisodeMatcher } from './matcher';
import { parseEpisodeNumber } from './parseEntry';
import { primeEpisode, primeRow, primeSeason, primeTitle } from './primeRow';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

/** Episode names Prime Video gives, some of them read as numbers */
const episodeName = fc.oneof(
  fc.constantFrom(
    '',
    'Into the Labyrinth',
    'The Reckoning',
    'Chapter Two',
    'Chapter Eight: Papa',
    'Episode 3',
    'Aflevering 4',
    '5',
    '12',
  ),
  fc.integer({ max: 30, min: 1 }).map((n) => `Episode ${n}`),
);

/** A split season's episode cell as Prime Video writes it */
const cellOf = (number: number, name: string) =>
  name ? `Episode ${number}: ${name}` : `Episode ${number}`;

describe('import-10: a later part of a split season is never read by number', () => {
  const later = fc.record({
    name: episodeName,
    number: fc.integer({ max: 30, min: 1 }),
    part: fc.integer({ max: 4, min: 2 }),
    season: fc.integer({ max: 9, min: 1 }),
  });

  it('its cell is text no episode number is read from', () => {
    fc.assert(
      fc.property(later, ({ name, number, part, season }) => {
        const row = primeRow(
          { part, season, show: 'Reacher' },
          cellOf(number, name),
          0,
          0,
        );
        expect(typeof row?.episode).toBe('string');
        expect(parseEpisodeNumber(row?.episode ?? 1)).toBeNull();
      }),
    );
  });

  // TMDB keeps the whole season: Part 2's episode 1 is TMDB's episode 9
  const PART_ONE = Array.from({ length: 30 }, (_, i) => `Part one ${i + 1}`);
  const reacher = {
    id: 1,
    numberOfSeasons: 9,
    seasons: Array.from({ length: 9 }, (_, i) => ({ seasonNumber: i + 1 })),
    title: 'Reacher',
  } as unknown as TvSeries;
  const reacherCatalog = {
    getSeason: async (_id: number, seasonNumber: number) =>
      ({
        episodes: PART_ONE.map(
          (title, i) =>
            ({ episodeNumber: i + 1, seasonNumber, title }) as Episode,
        ),
        seasonNumber,
      }) as unknown as Season,
    getTvSeries: async () => reacher,
    searchTvSeries: async () => [reacher],
  };

  it('never matches Part 1’s episode of the same number', async () => {
    await fc.assert(
      fc.asyncProperty(later, async ({ name, number, part, season }) => {
        const row = primeRow(
          { part, season, show: 'Reacher' },
          cellOf(number, name),
          0,
          0,
        );
        const result = await createEpisodeMatcher(reacherCatalog).match(row!);
        expect(result.kind).toBe('problem');
      }),
      { numRuns: 100 },
    );
  });

  /** TMDB's whole season 5: twenty episodes with names nothing else shares */
  const NAMES = [
    'Alpha Dawn',
    'Bravo Ridge',
    'Charlie Gate',
    'Delta Shore',
    'Echo Vale',
    'Foxtrot Keep',
    'Golf Harbour',
    'Hotel Spire',
    'India Marsh',
    'Juliet Fen',
    'Kilo Crest',
    'Lima Hollow',
    'Mike Tarn',
    'November Moor',
    'Oscar Weald',
    'Papa Brook',
    'Quebec Cove',
    'Romeo Heath',
    'Sierra Combe',
    'Tango Ness',
  ];

  const vikings = {
    firstAirDate: '2013-01-01',
    id: 7,
    numberOfSeasons: 5,
    posterImage: '',
    posterPath: '/7.jpg',
    releaseYear: '2013',
    seasons: [{ seasonNumber: 5 }],
    slug: '7-vikings',
    title: 'Vikings',
  } as unknown as TvSeries;

  const vikingsSeason = {
    episodes: NAMES.map((title, at) => ({
      airDate: '2017-01-01',
      description: '',
      episodeNumber: at + 1,
      hasAired: true,
      id: 5000 + at,
      runtime: 45,
      seasonNumber: 5,
      stillImage: '',
      stillPath: '',
      title,
    })),
    seasonNumber: 5,
  } as unknown as Season;

  const vikingsCatalog: Catalog = {
    getSeason: async (_id, seasonNumber) =>
      seasonNumber === 5 ? vikingsSeason : null,
    getTvSeries: async (id) => (id === 7 ? vikings : null),
    searchTvSeries: async () => [vikings],
  };

  it('is matched by its name in a later part, never by its number within the part', async () => {
    const { match } = createEpisodeMatcher(vikingsCatalog);
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 4, min: 1 }),
        fc.integer({ max: 10, min: 1 }),
        fc.option(fc.integer({ max: 19, min: 0 }), { nil: null }),
        async (part, number, named) => {
          const name = named === null ? '' : (NAMES[named] as string);
          const row = primeRow(
            { part, season: 5, show: 'Vikings' },
            cellOf(number, name),
            0,
            Date.parse('2026-01-01'),
          );
          expect(row).not.toBeNull();
          const result = await match(row as NonNullable<typeof row>);
          if (part === 1) {
            expect(result.kind).toBe('matched');
            if (result.kind === 'matched') {
              expect(result.episode.episodeNumber).toBe(number);
            }
          } else if (named === null) {
            // Nothing to find it by: the review list's
            expect(result.kind).toBe('problem');
          } else {
            expect(result.kind).toBe('matched');
            if (result.kind === 'matched') {
              expect(result.episode.episodeNumber).toBe(named + 1);
            }
          }
        },
      ),
    );
  });

  it('Part 1 still matches by number', () => {
    expect(
      primeRow({ season: 2, show: 'Reacher' }, 'Episode 4: Chapter Two', 0, 0),
    ).toMatchObject({ episode: 4 });
  });
});

describe('import-11: Prime titles and seasons', () => {
  const VERSION_LABELS = [
    '(4K UHD)',
    '(English Dubbed)',
    '[English Subtitled]',
    '[French Audio]',
    '(HD)',
    '[SD Version]',
  ];
  const title = fc
    .array(
      fc.oneof(
        fc.constantFrom('The Boys', 'Reacher', 'Fallout', ' ', '  ', '(TV)'),
        fc.constantFrom(...VERSION_LABELS),
        fc.constantFrom('[US]', '[uk]', '(US)'),
      ),
      { maxLength: 6, minLength: 1 },
    )
    .map((parts) => parts.join(' '));

  it('primeTitle is idempotent and leaves no version label, a country tag the matcher’s way', () => {
    fc.assert(
      fc.property(title, (text) => {
        const once = primeTitle(text);
        expect(primeTitle(once)).toBe(once);
        for (const label of VERSION_LABELS) {
          expect(once).not.toContain(label);
        }
        expect(once).not.toMatch(/\[[a-z]{2}\]/i);
      }),
    );
  });

  it('primeSeason reads a part of at least 1 and a season of 0 or more, or none', () => {
    const seasonText = fc
      .tuple(
        title,
        fc.constantFrom(' - ', ', ', ' ', ' – '),
        fc.constantFrom('Season', 'SEASON', 'season'),
        fc.nat({ max: 120 }),
        // Not "Part 0": it reads as part 0, which only sends rows to review
        fc.constantFrom('', ' - Part 2', ' Part 3', ', Part 1'),
      )
      .map(
        ([show, sep, label, n, part]) =>
          `${show}${sep}${label} ${String(n).padStart(2, '0')}${part}`,
      );
    fc.assert(
      fc.property(fc.oneof(seasonText, title, fc.string()), (text) => {
        const { part, season, show } = primeSeason(text);
        expect(part).toBeGreaterThanOrEqual(1);
        for (const label of VERSION_LABELS) {
          expect(show ?? '').not.toContain(label);
        }
        if (season !== null) {
          expect(Number.isInteger(season) && season >= 0).toBe(true);
        }
      }),
    );
  });

  it('primeSeason reads back the show, season and part it was written with', () => {
    const written = fc.record({
      label: fc.constantFrom('', ' (4K UHD)', ' [English Subtitled]'),
      part: fc.option(fc.integer({ max: 9, min: 1 })),
      season: fc.nat({ max: 120 }),
      sep: fc.constantFrom(' - ', ', ', ' ', ' – '),
      show: fc.constantFrom('The Boys', 'Reacher', 'Fallout', 'Gen V'),
      tag: fc.constantFrom('', ' (TV)', ' [US]', ' [uk]'),
      upper: fc.boolean(),
    });
    fc.assert(
      fc.property(written, ({ label, part, season, sep, show, tag, upper }) => {
        const text = `${show}${tag}${sep}Season ${String(season).padStart(2, '0')}${part === null ? '' : ` - Part ${part}`}${label}`;
        const country = /\[(\w\w)\]/.exec(tag)?.[1];
        const name = country ? `${show} (${country})` : show;
        expect(primeSeason(upper ? text.toUpperCase() : text)).toEqual({
          part: part ?? 1,
          season,
          show: upper ? name.toUpperCase() : name,
        });
      }),
    );
  });

  it('primeEpisode never reads episode 0', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc
            .tuple(fc.nat({ max: 99 }), fc.constantFrom('', ': Pilot', ':'))
            .map(([n, rest]) => `Episode ${String(n).padStart(3, '0')}${rest}`),
          fc.string(),
        ),
        (text) => {
          expect(primeEpisode(text)?.number).not.toBe(0);
        },
      ),
    );
  });
});
