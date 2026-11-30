import type { Episode, Season, TvSeries } from '@tvseri.es/schemas';
import { toSlug } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  type Catalog,
  compareTitles,
  createEpisodeMatcher,
  normalizeTitle,
  titleKey,
} from './matcher';

fc.configureGlobal({ numRuns: 400, seed: 20261130 });

/** A show in the fake catalogue: season number → its episode titles (numbered from 1) */
type Show = Readonly<{
  id: number;
  title: string;
  seasons: Readonly<Record<number, ReadonlyArray<string>>>;
}>;

const seriesOf = (show: Show): TvSeries =>
  ({
    firstAirDate: '2020-01-01',
    id: show.id,
    numberOfSeasons: Object.keys(show.seasons).length,
    posterImage: '',
    posterPath: '',
    releaseYear: '2020',
    seasons: Object.keys(show.seasons).map((n) => ({
      seasonNumber: Number(n),
    })),
    slug: `show-${show.id}`,
    title: show.title,
  }) as unknown as TvSeries;

const episodeOf = (
  seasonNumber: number,
  episodeNumber: number,
  title: string,
): Episode =>
  ({
    airDate: '2020-01-01',
    episodeNumber,
    id: seasonNumber * 1000 + episodeNumber,
    runtime: 30,
    seasonNumber,
    stillPath: '',
    title,
  }) as unknown as Episode;

/** A catalogue that searches by exact title (the matcher filters it again) and counts its calls */
const catalogOf = (shows: ReadonlyArray<Show>) => {
  const calls = {
    getSeason: [] as string[],
    getTvSeries: [] as number[],
    search: [] as string[],
  };
  const catalog: Catalog = {
    getSeason: async (id, seasonNumber) => {
      calls.getSeason.push(`${id}-${seasonNumber}`);
      const titles = shows.find((show) => show.id === id)?.seasons[
        seasonNumber
      ];
      return titles
        ? ({
            episodes: titles.map((title, i) =>
              episodeOf(seasonNumber, i + 1, title),
            ),
            seasonNumber,
          } as unknown as Season)
        : null;
    },
    getTvSeries: async (id) => {
      calls.getTvSeries.push(id);
      const show = shows.find((candidate) => candidate.id === id);
      return show ? seriesOf(show) : null;
    },
    searchTvSeries: async (title) => {
      calls.search.push(title);
      return shows.map(seriesOf);
    },
  };
  return { calls, catalog };
};

const WORDS = [
  'river',
  'harbour',
  'silent',
  'night',
  'garden',
  'stone',
  'winter',
  'letter',
  'mirror',
  'falcon',
] as const;

/** An episode title of plain words: no digits, no number labels, no cut */
const wordsTitle = fc
  .array(fc.constantFrom(...WORDS), { maxLength: 4, minLength: 2 })
  .map((words) => words.join(' '));

/** A season cell the matcher can't read: any season */
const unreadableSeason = fc.constantFrom('', 'Book Two', 'Arc', 'Saga');

const SHOW_TITLE = 'Harbour Lights';

/**
 * The slug past a leading article, as loose matching compares titles. An
 * independent copy of the rule, to keep "loose" fits out of the similar ones.
 */
const looseSlug = (title: string) =>
  toSlug(title).replace(/^(?:the|a|an)-(?=.)/, '');

describe('import-1: only certain evidence is written', () => {
  // Titles that contain the cell or differ from it by a word: "similar"
  const similarTo = (cell: string) =>
    fc
      .tuple(
        fc.constantFrom(...WORDS, 'part one', 'reunion', 'redux'),
        fc.boolean(),
      )
      .map(([extra, after]) =>
        after ? `${cell} ${extra}` : `${extra} ${cell}`,
      )
      .filter(
        (title) =>
          compareTitles(title, cell) === 'similar' &&
          looseSlug(title) !== looseSlug(cell),
      );

  const scenario = wordsTitle.chain((cell) =>
    fc.record({
      cell: fc.constant(cell),
      episodes: fc.array(similarTo(cell), { maxLength: 6, minLength: 1 }),
      season: fc.oneof(
        unreadableSeason,
        fc.constant('Season 1'),
        fc.constant(1 as number | string),
      ),
      seasons: fc.integer({ max: 3, min: 1 }),
    }),
  );

  it('a show whose episode titles are only similar to the cell never matches', async () => {
    await fc.assert(
      fc.asyncProperty(
        scenario,
        async ({ cell, episodes, season, seasons }) => {
          const show: Show = {
            id: 1,
            seasons: Object.fromEntries(
              Array.from({ length: seasons }, (_, i) => [i + 1, episodes]),
            ),
            title: SHOW_TITLE,
          };
          const { match } = createEpisodeMatcher(catalogOf([show]).catalog);
          const result = await match({
            episode: cell,
            season,
            title: SHOW_TITLE,
          });
          expect(result.kind).toBe('problem');
        },
      ),
    );
  });
});

describe('import-2: a bare number without a readable season', () => {
  const scenario = fc.record({
    episode: fc.integer({ max: 8, min: 1 }),
    numeric: fc.boolean(),
    regularSeasons: fc.integer({ max: 4, min: 2 }),
    season: unreadableSeason,
    withSpecials: fc.boolean(),
  });

  const seasonsOf = (regular: number, withSpecials: boolean) =>
    Object.fromEntries([
      ...(withSpecials ? [[0, ['Special']]] : []),
      ...Array.from({ length: regular }, (_, i) => [
        i + 1,
        Array.from({ length: 8 }, (_, e) => `S${i + 1} title ${e + 1}`),
      ]),
    ]);

  it('never matches on a show with two or more regular seasons', async () => {
    await fc.assert(
      fc.asyncProperty(
        scenario,
        async ({ episode, numeric, regularSeasons, season, withSpecials }) => {
          const show: Show = {
            id: 1,
            seasons: seasonsOf(regularSeasons, withSpecials),
            title: SHOW_TITLE,
          };
          const { match } = createEpisodeMatcher(catalogOf([show]).catalog);
          const result = await match({
            episode: numeric ? episode : String(episode),
            season,
            title: SHOW_TITLE,
          });
          expect(result.kind).toBe('problem');
        },
      ),
    );
  });

  it('matches that episode of the only regular season, specials aside', async () => {
    await fc.assert(
      fc.asyncProperty(
        scenario,
        async ({ episode, numeric, season, withSpecials }) => {
          const show: Show = {
            id: 1,
            seasons: seasonsOf(1, withSpecials),
            title: SHOW_TITLE,
          };
          const { match } = createEpisodeMatcher(catalogOf([show]).catalog);
          const result = await match({
            episode: numeric ? episode : String(episode),
            season,
            title: SHOW_TITLE,
          });
          expect(result).toMatchObject({
            episode: { episodeNumber: episode },
            kind: 'matched',
            seasonNumber: 1,
          });
        },
      ),
    );
  });
});

describe('import-3: ambiguity is never a match', () => {
  it('the same exact title in two seasons, season unknown, is a problem', async () => {
    const scenario = fc.record({
      cell: wordsTitle,
      fillers: fc.array(fc.constantFrom('alpha', 'beta', 'gamma'), {
        maxLength: 3,
      }),
      positions: fc.tuple(fc.nat(3), fc.nat(3)),
      season: unreadableSeason,
      seasons: fc.uniqueArray(fc.integer({ max: 5, min: 0 }), {
        maxLength: 3,
        minLength: 2,
      }),
    });
    await fc.assert(
      fc.asyncProperty(
        scenario,
        async ({ cell, fillers, positions, season, seasons }) => {
          const insert = (at: number) => {
            const titles: string[] = [...fillers];
            titles.splice(Math.min(at, titles.length), 0, cell);
            return titles;
          };
          const show: Show = {
            id: 1,
            seasons: Object.fromEntries(
              seasons.map((n, i) => [n, insert(positions[i % 2]!)]),
            ),
            title: SHOW_TITLE,
          };
          const { match } = createEpisodeMatcher(catalogOf([show]).catalog);
          const result = await match({
            episode: cell,
            season,
            title: SHOW_TITLE,
          });
          expect(result.kind).toBe('problem');
        },
      ),
    );
  });

  it('two namesakes with the exact episode title are ambiguous, never a match', async () => {
    const scenario = fc.record({
      cell: wordsTitle,
      namesakes: fc.integer({ max: 7, min: 2 }),
      season: fc.oneof(unreadableSeason, fc.constant('Season 1')),
    });
    await fc.assert(
      fc.asyncProperty(scenario, async ({ cell, namesakes, season }) => {
        const shows = Array.from(
          { length: namesakes },
          (_, i): Show => ({
            id: i + 1,
            seasons: { 1: ['opening', cell] },
            title: SHOW_TITLE,
          }),
        );
        const { match } = createEpisodeMatcher(catalogOf(shows).catalog);
        const result = await match({
          episode: cell,
          season,
          title: SHOW_TITLE,
        });
        expect(result).toMatchObject({ problem: { kind: 'ambiguous' } });
        // The review list offers at most four of them
        expect(
          result.kind === 'problem' && result.problem.kind === 'ambiguous'
            ? result.problem.candidates.map((c) => c.id)
            : [],
        ).toEqual(shows.slice(0, 4).map((s) => s.id));
      }),
    );
  });

  it('a namesake with the exact title beats one that has only the number', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ max: 3, min: 1 }), async (number) => {
        const cell = `Episode ${number}`;
        const shows: ReadonlyArray<Show> = [
          // Has episode `number`, under another title: numbered evidence
          { id: 1, seasons: { 1: ['a', 'b', 'c'] }, title: SHOW_TITLE },
          // Has the exact title, elsewhere in the season
          {
            id: 2,
            seasons: { 1: ['x', 'y', 'z', cell] },
            title: SHOW_TITLE,
          },
        ];
        const { match } = createEpisodeMatcher(catalogOf(shows).catalog);
        const result = await match({
          episode: cell,
          season: 'Season 1',
          title: SHOW_TITLE,
        });
        expect(result).toMatchObject({
          episode: { episodeNumber: 4 },
          kind: 'matched',
          tvSeries: { id: 2 },
        });
      }),
    );
  });
});

/** Non-Latin text a slug drops, with digits and Latin words a slug keeps */
const NON_LATIN = ['東京', 'ソウル', '大阪', 'ロマンス', '서울', 'ドラマ'];
const mixedTitle = fc
  .array(
    fc.oneof(
      fc.constantFrom(...NON_LATIN),
      fc.constantFrom('2', '1', '24', 'Love', 'love', 'Night'),
      fc.constantFrom(' ', ': ', '!', ', ', '-', "'"),
    ),
    { maxLength: 5, minLength: 1 },
  )
  .map((parts) => parts.join(''))
  .filter((title) => title.trim() !== '');

/**
 * The letters and digits of a title, each the way a slug spells it, and as
 * itself where a slug drops it: what two titles must share to be "exact".
 */
const lettersOf = (title: string) =>
  [...title.toLowerCase()]
    .filter((char) => /[\p{L}\p{N}]/u.test(char))
    .map((char) => toSlug(char) || char)
    .join('');

describe('import-4: an exact title agrees on its letters', () => {
  it('compareTitles is exact only for titles with the same letters', () => {
    fc.assert(
      fc.property(mixedTitle, mixedTitle, (a, b) => {
        if (compareTitles(a, b) === 'exact') {
          expect(lettersOf(a)).toBe(lettersOf(b));
        }
      }),
    );
  });

  it('a Latin title with letters a slug drops still compares by slug', () => {
    // ǎ, ḍ, ħ, ŋ: Latin letters slugify drops; the rest of the word names the title
    const latinTitle = fc
      .array(
        fc.oneof(
          fc.constantFrom('Tǎ', 'Ḍark', 'Ħarbour', 'Saŋ', 'night', 'Stone'),
          fc.constantFrom(' ', ': ', '!', ' - '),
        ),
        { maxLength: 5, minLength: 1 },
      )
      .map((parts) => parts.join(''))
      .filter((title) => toSlug(title) !== '');
    fc.assert(
      fc.property(latinTitle, fc.constantFrom('!', '?', ' ', '.'), (t, end) => {
        const variant = `${t.toUpperCase()}${end}`;
        expect(compareTitles(t, variant)).toBe('exact');
        expect(titleKey(variant)).toBe(titleKey(t));
      }),
    );
  });

  it('a Latin letter a slug drops still compares by slug', () => {
    expect(compareTitles('Hawaiʻi Five-0', 'Hawaii Five-0')).toBe('exact');
    expect(titleKey('Hawaiʻi Five-0')).toBe(titleKey('Hawaii Five-0'));
  });

  it('two non-Latin titles ending in the same number are different titles', () => {
    expect(compareTitles('東京2', 'ソウル2')).not.toBe('exact');
    expect(titleKey('東京2')).not.toBe(titleKey('ソウル2'));
  });

  it('a non-Latin episode title ending in a number matches only itself', async () => {
    const show: Show = {
      id: 1,
      seasons: { 1: ['ソウル2', '大阪3'] },
      title: SHOW_TITLE,
    };
    const { match } = createEpisodeMatcher(catalogOf([show]).catalog);
    for (const episode of ['東京2', '東京2...', 'The 東京2']) {
      expect(
        await match({ episode, season: 'Season 1', title: SHOW_TITLE }),
      ).toMatchObject({ kind: 'problem' });
    }
  });
});

/** Titles as services write them: words, punctuation, '#', case, accents, other scripts */
const titleArb = fc.oneof(
  fc.string({ maxLength: 30, unit: 'grapheme' }),
  fc.string({
    maxLength: 30,
    unit: fc.constantFrom(
      ...'The Show #1: Part ...!?(U.K.)(tv) ÉéÅ日本 '.split(''),
    ),
  }),
  fc.string({ maxLength: 260, minLength: 190, unit: 'grapheme-ascii' }),
);

describe('import-5: titleKey is the matcher’s exact title', () => {
  /** Spellings of a few titles: case, punctuation, the tags normalizeTitle reads */
  const spelling = fc
    .tuple(
      fc.constantFrom(
        'the office',
        'office',
        'dark',
        '東京',
        '東京 2',
        'top boy',
      ),
      fc.constantFrom('', ' (U.K.)', ' (uk)', ' (TV)', ' (2005)', '!', "'s"),
      fc.boolean(),
    )
    .map(([title, tag, upper]) => {
      const text = `${title}${tag}`;
      return upper ? text.toUpperCase() : text;
    });

  it('two titles share a key exactly when the matcher calls them the same', () => {
    fc.assert(
      fc.property(fc.oneof(spelling, mixedTitle), spelling, (a, b) => {
        expect(titleKey(a) === titleKey(b)).toBe(
          compareTitles(normalizeTitle(a), normalizeTitle(b)) === 'exact',
        );
      }),
    );
  });

  it('gives one key to any titles the matcher reads as exactly the same', () => {
    // One way only: a key stops at 200 characters, so long titles that differ
    // past it share one while the matcher calls them similar
    fc.assert(
      fc.property(
        titleArb,
        titleArb,
        fc.constantFrom('upper', 'pad', 'abbreviated', 'other'),
        (base, other, how) => {
          // Netflix's "(U.K.)" and "(TV)" read as TMDB's "(UK)" and nothing
          const a = how === 'abbreviated' ? `${base} (U.K.) (TV)` : base;
          const b =
            how === 'upper'
              ? a.toUpperCase()
              : how === 'pad'
                ? `  ${a} `
                : how === 'abbreviated'
                  ? `${base}  (UK)`
                  : other;
          if (compareTitles(normalizeTitle(a), normalizeTitle(b)) === 'exact') {
            expect(titleKey(a)).toBe(titleKey(b));
          }
        },
      ),
    );
  });

  it('never holds a #, never runs past 200 characters', () => {
    fc.assert(
      fc.property(
        fc.oneof(titleArb, fc.string({ maxLength: 400, unit: 'grapheme' })),
        (title) => {
          const key = titleKey(title);
          expect(key).not.toContain('#');
          expect(key.length).toBeLessThanOrEqual(200);
        },
      ),
    );
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom(...WORDS), { maxLength: 60, minLength: 20 }),
        (words) => {
          const slug = toSlug(words.join(' '));
          expect(titleKey(words.join(' '))).toBe(slug.slice(0, 200));
        },
      ),
    );
  });
});

describe('import-6: normalizeTitle is idempotent', () => {
  const tagged = fc
    .array(
      fc.constantFrom(
        'dark',
        ' ',
        '(tv)',
        '(TV)',
        '(t',
        'v)',
        '(u.k.)',
        '(U.S.)',
        '(uk)',
        '(',
        ')',
      ),
      { maxLength: 8 },
    )
    .map((parts) => parts.join(''));

  it('normalising twice is normalising once', () => {
    fc.assert(
      fc.property(fc.oneof(tagged, fc.string()), (title) => {
        const once = normalizeTitle(title);
        expect(normalizeTitle(once)).toBe(once);
        expect(titleKey(once)).toBe(titleKey(title));
      }),
    );
  });

  it('drops every (TV) tag', () => {
    expect(normalizeTitle('Dark (TV) (TV)')).toBe('dark');
    expect(normalizeTitle('Dark (t(tv)v)')).toBe('dark');
  });
});

describe('import-9: a cut text is never read as a number', () => {
  const scenario = fc.record({
    ellipsis: fc.constantFrom('...', '…'),
    labelled: fc.boolean(),
    number: fc.integer({ max: 9, min: 1 }),
  });

  it('"Episode 1..." or "1..." never matches episode 1 by its number', async () => {
    await fc.assert(
      fc.asyncProperty(scenario, async ({ ellipsis, labelled, number }) => {
        const show: Show = {
          id: 1,
          // Episode `number` (and its tens) exist, under titles the cut text doesn't start
          seasons: {
            1: Array.from({ length: 19 }, (_, i) => `Chapter ${WORDS[i % 10]}`),
          },
          title: SHOW_TITLE,
        };
        const { match } = createEpisodeMatcher(catalogOf([show]).catalog);
        const episode = `${labelled ? 'Episode ' : ''}${number}${ellipsis}`;
        const result = await match({
          episode,
          season: 'Season 1',
          title: SHOW_TITLE,
        });
        expect(result.kind).toBe('problem');
      }),
    );
  });
});

describe('import-40: the episodes offered are capped', () => {
  it('a season with no fitting title offers its episodes, at most 60', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ max: 90, min: 1 }), async (count) => {
        const show: Show = {
          id: 1,
          seasons: {
            1: Array.from({ length: count }, (_, i) => `Pilot ${i + 1}`),
            2: ['Pilot one'],
          },
          title: SHOW_TITLE,
        };
        const { match } = createEpisodeMatcher(catalogOf([show]).catalog);
        const result = await match({
          episode: 'harbour winter mirror',
          season: 'Season 1',
          title: SHOW_TITLE,
        });
        expect(result).toMatchObject({
          problem: { kind: 'episode-not-found' },
        });
        const episodes =
          result.kind === 'problem' &&
          result.problem.kind === 'episode-not-found'
            ? result.problem.episodes
            : [];
        expect(episodes.map((e) => e.episodeNumber)).toEqual(
          Array.from({ length: Math.min(count, 60) }, (_, i) => i + 1),
        );
        expect(episodes.every((e) => e.seasonNumber === 1)).toBe(true);
      }),
      { numRuns: 40 },
    );
  });
});

describe('import-40: lookups are shared per matcher', () => {
  const TITLES = ['Harbour Lights', 'harbour lights', 'Stone Garden'];
  const row = fc.record({
    episode: fc.oneof(
      fc.integer({ max: 70, min: 1 }),
      wordsTitle,
      wordsTitle.map((title) => `${title}...`),
    ),
    season: fc.oneof(
      fc.constantFrom('', 'Season 1', 'Season 2', 'Specials'),
      fc.integer({ max: 3, min: 0 }),
    ),
    title: fc.oneof(
      fc.constantFrom(...TITLES),
      fc.constantFrom(...TITLES).map((title) => `${title}...`),
      fc.constantFrom('Harbour Lights (UK)', 'Harbour Lights (2019)'),
    ),
  });
  const shows: ReadonlyArray<Show> = [
    {
      id: 1,
      seasons: {
        0: ['river night'],
        1: Array.from({ length: 70 }, (_, i) => `${WORDS[i % 10]} ${i}`),
        2: ['silent night', 'stone garden'],
      },
      title: 'Harbour Lights',
    },
    {
      id: 2,
      seasons: { 1: ['silent night', 'winter letter'] },
      title: 'Harbour Lights',
    },
    { id: 3, seasons: { 1: ['mirror falcon'] }, title: 'Stone Garden' },
    ...Array.from(
      { length: 4 },
      (_, i): Show => ({
        id: 10 + i,
        seasons: { 1: ['river'] },
        title: `Harbour Light ${i}`,
      }),
    ),
  ];

  it('searches a title once, reads a season once, and caps what it offers', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(row, { maxLength: 12, minLength: 1 }),
        async (rows) => {
          const { calls, catalog } = catalogOf(shows);
          const { match } = createEpisodeMatcher(catalog);
          const results = await Promise.all(rows.map((r) => match(r)));
          expect(new Set(calls.search).size).toBe(calls.search.length);
          expect(new Set(calls.getSeason).size).toBe(calls.getSeason.length);
          expect(new Set(calls.getTvSeries).size).toBe(
            calls.getTvSeries.length,
          );
          for (const result of results) {
            if (result.kind !== 'problem') {
              continue;
            }
            const { problem } = result;
            if (problem.kind === 'ambiguous') {
              expect(problem.candidates.length).toBeLessThanOrEqual(4);
            }
            if (problem.kind === 'episode-not-found') {
              expect(problem.episodes.length).toBeLessThanOrEqual(60);
            }
          }
        },
      ),
      { numRuns: 60 },
    );
  });
});
