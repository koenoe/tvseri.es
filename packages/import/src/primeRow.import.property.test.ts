import type { Episode, Season, TvSeries } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { createEpisodeMatcher } from './matcher';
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
        const text = name ? `Episode ${number}: ${name}` : `Episode ${number}`;
        const row = primeRow({ part, season, show: 'Reacher' }, text, 0, 0);
        expect(typeof row?.episode).toBe('string');
        expect(parseEpisodeNumber(row?.episode ?? 1)).toBeNull();
      }),
    );
  });

  // TMDB keeps the whole season: Part 2's episode 1 is TMDB's episode 9
  const PART_ONE = Array.from({ length: 30 }, (_, i) => `Part one ${i + 1}`);
  const series = {
    id: 1,
    numberOfSeasons: 9,
    seasons: Array.from({ length: 9 }, (_, i) => ({ seasonNumber: i + 1 })),
    title: 'Reacher',
  } as unknown as TvSeries;
  const catalog = {
    getSeason: async (_id: number, seasonNumber: number) =>
      ({
        episodes: PART_ONE.map(
          (title, i) =>
            ({ episodeNumber: i + 1, seasonNumber, title }) as Episode,
        ),
        seasonNumber,
      }) as unknown as Season,
    getTvSeries: async () => series,
    searchTvSeries: async () => [series],
  };

  it('never matches Part 1’s episode of the same number', async () => {
    await fc.assert(
      fc.asyncProperty(later, async ({ name, number, part, season }) => {
        const text = name ? `Episode ${number}: ${name}` : `Episode ${number}`;
        const row = primeRow({ part, season, show: 'Reacher' }, text, 0, 0);
        const result = await createEpisodeMatcher(catalog).match(row!);
        expect(result.kind).toBe('problem');
      }),
      { numRuns: 100 },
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
