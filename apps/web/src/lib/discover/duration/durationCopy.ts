import { DURATION_TILES } from '@tvseri.es/constants';
import { DURATION_BUCKETS, type DurationBucket } from '@tvseri.es/schemas';

import { pluralCapped } from '@/lib/format/text';

/** The length a slug names, or null */
export const durationEntryOf = (slug: string) =>
  DURATION_BUCKETS.includes(slug as DurationBucket)
    ? DURATION_TILES[slug as DurationBucket]
    : null;

/** The page's heading names the list: this names the grid itself */
export const DURATION_LIST_TITLE = 'All series';

/** The hero's range, unless it is the name itself (one season's) */
export const durationRange = ({
  name,
  range,
}: Readonly<{ name: string; range: string }>) =>
  range === name ? null : range;

/** "1,240 miniseries", in the length's own noun */
export const durationCount = (bucket: DurationBucket, count: number) =>
  pluralCapped(count, DURATION_TILES[bucket].noun);

/** "Under 6 hours" → "That’s under 6 hours"; "The long haul" → "That’s the long haul" */
export const durationEnd = (name: string) =>
  `That’s ${name.charAt(0).toLowerCase()}${name.slice(1)}`;
