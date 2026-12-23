import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';

import { DAY_BUILD_TTL, readDayBuild } from '@/lib/db/cache/readThroughDay';
import { PARTIAL_TTL } from '@/utils/cacheHeader';

/**
 * How Home's day builds are kept: One season in stills (`stillsOfDay.ts`),
 * What's on (`whatsOn.ts`) and What to binge (`bingeWall.ts`).
 */

type Slot = 'binge-wall' | 'stills' | 'whats-on';

/** Called with the number of lookups that failed while building */
export type Report = (failed: number) => void;

/** `result` is undefined when there is nothing to show */
export type HomeBuild<T> = Readonly<{
  partial: boolean;
  result: T | undefined;
}>;

/**
 * A slot's day build, made once per day (Cache table, 24 h; 1 h
 * when lookups failed on the way; nothing built is never stored, so the next
 * read tries again). Yesterday's stands in while today's is built or when it
 * can't be, as `partial`. The key's version is shared with the web's request URL
 * (`HOME_BUILDS_VERSION`).
 */
export const readHomeBuild = <T>({
  build,
  date,
  slot,
}: Readonly<{
  build: (report: Report) => Promise<T | undefined>;
  date: string;
  slot: Slot;
}>): Promise<HomeBuild<T>> =>
  readDayBuild<HomeBuild<T>>({
    day: date,
    key: (day) => `home:${slot}:v${HOME_BUILDS_VERSION}:${day}`,
    load: async () => {
      let failed = 0;
      const result = await build((count) => {
        failed += count;
      });
      return { partial: failed > 0, result };
    },
    ttl: ({ partial, result }) =>
      result ? (partial ? PARTIAL_TTL : DAY_BUILD_TTL) : false,
  });
