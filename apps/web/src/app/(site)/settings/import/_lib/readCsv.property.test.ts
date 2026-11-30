import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { detectSource } from './columns';
import { prepareRows } from './prepareRows';
import { readCsv } from './readCsv';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

const NOW = new Date(2026, 10, 30, 21, 0).getTime();

/**
 * The API's history export, cell for cell (apps/api/src/lib/export/csv.ts,
 * which the web can't import): RFC 4180 quoting, an apostrophe before a
 * cell that starts like a formula, CRLF.
 */
const csvCell = (value: string | number | null) => {
  let text = value === null ? '' : String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

type Watched = Readonly<{
  title: string;
  seasonNumber: number;
  episodeNumber: number;
  /** ISO time, or null: "I don't remember" */
  watchedAt: string | null;
  watchProvider: string | null;
}>;

const exportCsv = (history: ReadonlyArray<Watched>) =>
  `${[
    ['title', 'season', 'episode', 'date', 'watchProvider'],
    ...history.map((item) => [
      item.title,
      item.seasonNumber,
      item.episodeNumber,
      item.watchedAt?.slice(0, 10) ?? null,
      item.watchProvider,
    ]),
  ]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n')}\r\n`;

/** Show titles as TMDB has them: commas, quotes, line breaks, formula-like starts */
const title = fc
  .tuple(
    fc.constantFrom('', '=', '+', '-', '@', "'", '"'),
    fc.constantFrom('Fargo', 'Year One', '1 Day Left', 'Allo', 'x'),
    fc.constantFrom('', ', "Year One"', "'s", '\nPart 2', ' & Co'),
  )
  .map(([start, body, end]) => `${start}${body}${end}`)
  // A title that starts with an apostrophe before = + - @ loses it on the
  // way back: a known gap of the format (see the report)
  .filter((text) => !/^'[=+\-@]/.test(text));

const watched = fc.record({
  episodeNumber: fc.integer({ max: 30, min: 0 }),
  seasonNumber: fc.integer({ max: 10, min: 0 }),
  title,
  watchedAt: fc.option(
    fc
      .integer({ max: NOW - 2 * 86_400_000, min: Date.UTC(2000, 0, 2) })
      .map((ms) => new Date(ms).toISOString()),
  ),
  watchProvider: fc.option(
    fc.constantFrom('Netflix', 'Apple TV+', 'BBC iPlayer'),
  ),
});

/** Watched items are one per show and episode; namesake shows aside (see the report) */
const history = fc.uniqueArray(watched, {
  maxLength: 15,
  minLength: 1,
  selector: (item) =>
    `${item.title}|${item.seasonNumber}|${item.episodeNumber}`,
});

const dayOf = (ms: number) => {
  const date = new Date(ms);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

describe('import-28: our own history export imports back unchanged', () => {
  it('file → columns → rows gives the history back', async () => {
    await fc.assert(
      fc.asyncProperty(history, async (items) => {
        const file = await readCsv(
          new File([exportCsv(items)], 'history.csv', { type: 'text/csv' }),
        );
        if (typeof file === 'string') {
          throw new Error(`rejected: ${file}`);
        }
        const source = detectSource(file.headers);
        expect(source.recognised).toBe(true);
        const prepared = prepareRows(file.rows, source.mapping, { now: NOW });
        expect(
          prepared.rows.map((row) => ({
            date: row.watchedAt === null ? null : dayOf(row.watchedAt),
            episode: row.episode,
            season: row.season,
            title: row.title,
            watchProvider: row.watchProvider ?? null,
          })),
        ).toEqual(
          items.map((item) => ({
            date: item.watchedAt?.slice(0, 10) ?? null,
            episode: String(item.episodeNumber),
            season: String(item.seasonNumber),
            title: item.title,
            watchProvider: item.watchProvider,
          })),
        );
      }),
    );
  });
});
