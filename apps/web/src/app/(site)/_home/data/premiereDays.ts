import type { Premiere, PremiereKind } from '@tvseri.es/schemas';
import { daysBetweenUtc } from '@tvseri.es/utils';

/**
 * A premiere as the API's answer may hold it: a list cached before
 * Premieres meant only premieres still carries finales and specials
 */
type CachedPremiere = Omit<Premiere, 'kind'> & Readonly<{ kind: string }>;

const KINDS = {
  'new-series': true,
  'season-premiere': true,
} as const satisfies Record<PremiereKind, true>;

const isPremiere = (item: CachedPremiere): item is Premiere =>
  Object.hasOwn(KINDS, item.kind);

/**
 * Premieres as seen on `day`: `daysAway` from that day (the API's count is
 * from the day it built the list, which a cache can serve a day later), and
 * none that already aired. An older cached list's finale or special is left
 * out rather than labelled as a premiere.
 */
export function onDay(
  premieres: ReadonlyArray<CachedPremiere>,
  day: string,
): Premiere[] {
  return premieres
    .filter(isPremiere)
    .map((premiere) => ({
      ...premiere,
      daysAway: daysBetweenUtc(day, premiere.date),
    }))
    .filter((premiere) => premiere.daysAway >= 0);
}
