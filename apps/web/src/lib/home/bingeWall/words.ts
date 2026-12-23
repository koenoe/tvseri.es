import type { BingePick, BingeWallKey } from '@tvseri.es/schemas';
import { formatDuration, formatDurationWords, plural } from '@tvseri.es/utils';

/**
 * What to binge's words. The names depend on the day and on where the
 * viewer is, so no answer carries them: the web and the app name a wall
 * from its key (`contract/rules/binge-wall/names.json`).
 */

export type WhenAndWhere = Readonly<{
  /** ISO 3166-1; null when it isn't known, which reads as the northern half */
  country: string | null;
  /** `YYYY-MM-DD`, the viewer's today */
  day: string;
}>;

/**
 * Countries with their seasons the other way round: those south of the
 * equator where the year has seasons to speak of
 */
const SOUTHERN: ReadonlySet<string> = new Set([
  'AO',
  'AR',
  'AU',
  'BO',
  'BR',
  'BW',
  'CL',
  'FJ',
  'FK',
  'LS',
  'MG',
  'MU',
  'MW',
  'MZ',
  'NA',
  'NC',
  'NZ',
  'PE',
  'PY',
  'RE',
  'SZ',
  'TO',
  'UY',
  'VU',
  'WS',
  'ZA',
  'ZM',
  'ZW',
]);

/** By quarter from December, the northern half's */
const SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;

/** Whole months, as people say it: December is winter from its first day */
function seasonOf({ country, day }: WhenAndWhere): string {
  const month = Number(day.slice(5, 7));
  const quarter = Math.floor((month % 12) / 3);
  const shift = country !== null && SOUTHERN.has(country) ? 2 : 0;
  return SEASONS[(quarter + shift) % SEASONS.length] ?? SEASONS[0];
}

/** "Tonight", "This weekend", "This month", "This winter" */
export function wallName(key: BingeWallKey, when: WhenAndWhere): string {
  if (key === 'tonight') {
    return 'Tonight';
  }
  return `This ${key === 'season' ? seasonOf(when) : key}`;
}

/** Where the four names don't fit side by side: "Weekend", "Winter" */
export const wallShortName = (key: BingeWallKey, when: WhenAndWhere) =>
  wallName(key, when).replace(/^This (.)/, (_, letter: string) =>
    letter.toUpperCase(),
  );

/** "What to binge this weekend" */
export const wallHeading = (key: BingeWallKey, when: WhenAndWhere) =>
  `What to binge ${wallName(key, when).toLowerCase()}`;

/** "Season 1", "Rest of season 3", "6 seasons" */
export function coversLabel(covers: BingePick['covers']): string {
  switch (covers.kind) {
    case 'season':
      return `Season ${covers.season}`;
    case 'rest':
      return `Rest of season ${covers.season}`;
    case 'series':
      return plural(covers.seasons, 'season');
  }
}

const TEN_HOURS = 600;

/** Ten hours and up have no use for minutes */
const rounded = (minutes: number) =>
  minutes < TEN_HOURS ? minutes : Math.round(minutes / 60) * 60;

/** "7h 54m", "47h" */
export const pickLength = (minutes: number) => formatDuration(rounded(minutes));

/** Spoken: "The Wire, 5 seasons, 60 hours, on your watchlist" */
export const pickLabel = (
  title: string,
  { covers, minutes, own }: Pick<BingePick, 'covers' | 'minutes' | 'own'>,
) =>
  [
    title,
    coversLabel(covers),
    formatDurationWords(rounded(minutes)),
    ...(own === 'watchlist' ? ['on your watchlist'] : []),
  ].join(', ');
