import type { DurationBucket } from '@tvseri.es/schemas';

/**
 * Discover's five lengths, as the hub's Duration doors and their landings
 * (`/duration/{length}`) name and describe them; the counts and art come
 * from the API.
 */
export type DurationTileEntry = Readonly<{
  name: string;
  dress: 'backdrop' | 'deck';
  /** the count's noun: "1,104 miniseries", "9,870 series" */
  noun: 'miniseries' | 'series';
  /**
   * the line in an estimated count's place: three of the five counts are
   * scaled from a sample of popular shows, never printed as a number
   */
  line: string;
  /** its stretch of the ruler above the tiles, said once there */
  range: string;
  /** the count line's icon: One weekend keeps its clock */
  glyph?: 'clock';
  /** its landing's one plain line */
  about: string;
  position?: string;
}>;

export const DURATION_TILES: Readonly<
  Record<DurationBucket, DurationTileEntry>
> = {
  'complete-stories': {
    about:
      'Series that have ended, so you can watch them from start to finish.',
    dress: 'deck',
    line: 'Ended series',
    name: 'Complete stories',
    noun: 'series',
    range: 'Ended, any length',
  },
  'long-haul': {
    about: 'Five seasons or more.',
    dress: 'backdrop',
    line: '5+ seasons',
    name: 'The long haul',
    noun: 'series',
    position: 'center 25%',
    range: '5+ seasons',
  },
  'one-season': {
    about: 'One season of about ten episodes.',
    dress: 'deck',
    line: 'About 10 episodes',
    name: 'One season',
    noun: 'series',
    range: 'One season',
  },
  'one-weekend': {
    about: 'Six to ten hours in all: a weekend’s worth.',
    dress: 'deck',
    glyph: 'clock',
    line: '6 to 10 hours',
    name: 'One weekend',
    noun: 'series',
    range: '6–10 h',
  },
  'under-6-hours': {
    about: 'Miniseries under six hours in all.',
    dress: 'backdrop',
    line: 'Miniseries',
    name: 'Under 6 hours',
    noun: 'miniseries',
    range: 'Under 6 h',
  },
};
