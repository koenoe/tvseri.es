import { cacheControlHeader } from '@tvseri.es/constants';

import statsPath from '@/lib/routing/statsPath';

import { parseStatsYear, type YearState } from '@/lib/stats/statsYear';
import { CARD_THEMES, type CardTheme } from './theme';

/**
 * The card route's contract (`/u/{username}/stats/{year}/card`), shared by
 * the route, the og:image and the share UI. Pure: the client imports it.
 *
 * `?format=story|square` (default square) and `?theme=dark|colour` (default
 * dark). A missing value is the default. An unknown value, any other query key and a repeated key are a
 * 400, so made-up URLs never become renders or CDN entries of their own (the
 * CDN keys on the full URL).
 */

export type CardFormat = 'story' | 'square';

const CARD_FORMATS: ReadonlyArray<CardFormat> = ['story', 'square'];

export const CARD_SIZES: Readonly<
  Record<CardFormat, Readonly<{ width: number; height: number }>>
> = {
  square: { height: 1080, width: 1080 },
  story: { height: 1920, width: 1080 },
};

type CardRequest = Readonly<{
  year: number;
  format: CardFormat;
  theme: CardTheme;
}>;

type CardRequestResult =
  | Readonly<{ ok: true; request: CardRequest }>
  | Readonly<{ ok: false; status: 400 | 404; message: string }>;

const pick = <T extends string>(
  value: string | null,
  allowed: ReadonlyArray<T>,
  fallback: T,
): T | null => {
  if (value === null || value === '') {
    return fallback;
  }
  return allowed.find((item) => item === value) ?? null;
};

const CARD_QUERY_KEYS: ReadonlySet<string> = new Set(['format', 'theme']);

const BAD_QUERY: CardRequestResult = {
  message: 'format is story or square, theme dark or colour',
  ok: false,
  status: 400,
};

/** Only `format` and `theme`, each at most once */
const isCardQuery = (query: URLSearchParams) => {
  const keys = [...query.keys()];
  return (
    keys.every((key) => CARD_QUERY_KEYS.has(key)) &&
    new Set(keys).size === keys.length
  );
};

/**
 * Reads the year and the query. A year without a Stats page is a 404, by
 * the page's own rule (`parseStatsYear`); whether it has a card yet is
 * checked against the clock afterwards (`cardYearMessage`).
 */
export function parseCardRequest(
  yearParam: string,
  query: URLSearchParams,
): CardRequestResult {
  const year = parseStatsYear(yearParam);
  if (year === null) {
    return { message: 'Not found', ok: false, status: 404 };
  }
  if (!isCardQuery(query)) {
    return BAD_QUERY;
  }
  const format = pick(query.get('format'), CARD_FORMATS, 'square');
  const theme = pick(query.get('theme'), CARD_THEMES, 'dark');
  if (!format || !theme) {
    return BAD_QUERY;
  }
  return { ok: true, request: { format, theme, year } };
}

/**
 * Why a year has no card yet ("No card for 2026 before December"); null
 * when it has one (`hasShareCard`, read as the clock's `shareCard`)
 */
export function cardYearMessage(
  year: number,
  clock: Readonly<{ state: YearState; shareCard: boolean }>,
): string | null {
  if (clock.shareCard) {
    return null;
  }
  return clock.state === 'current'
    ? `No card for ${year} before December`
    : 'Not found';
}

export function cardPath(
  username: string,
  year: number,
  options: Readonly<{ format: CardFormat; theme: CardTheme }>,
): string {
  const query = new URLSearchParams({
    format: options.format,
    theme: options.theme,
  });
  return `${statsPath(username, year)}/card?${query}`;
}

/** The card is a JPEG: posters and gradients are photographic */
export const CARD_CONTENT_TYPE = 'image/jpeg';

/**
 * "nina-2025-square.jpg", "nina-2025-story-colour.jpg": the pattern
 * (`{username}-{year}-{format}[-colour]`), with the JPEG's extension
 */
export const cardFileName = (
  username: string,
  year: number,
  format: CardFormat,
  theme: CardTheme,
) => `${username}-${year}-${format}${theme === 'colour' ? '-colour' : ''}.jpg`;

/**
 * The card is the same for every viewer: the `statsCard` profile. A mark
 * expires only the server's entry (`renderCardImage`'s tags), never the
 * CDN's copy: a changed year reaches a shared card within about two days.
 * A card drawn with a failed poster (`degraded`) gets the `unavailable`
 * profile at the CDN only instead, so the posters come back within minutes.
 */
export function cardCacheControl(degraded: boolean): string {
  return degraded
    ? cacheControlHeader('unavailable', { scope: 'cdn' })
    : cacheControlHeader('statsCard');
}

/**
 * Private browser caching for the owner-only `/card` endpoint so a CDN never
 * serves one member's authenticated response to another caller.
 */
export function privateCardCacheControl(degraded: boolean): string {
  return degraded
    ? 'private, no-store'
    : cacheControlHeader('statsCard', { scope: 'private' });
}
