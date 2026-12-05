import type { StatsUser } from '@/lib/stats/loaders';
import type { YearState } from '@/lib/stats/statsYear';

/** What every Stats section gets from the page; each loads its own data */
export type SectionProps = Readonly<{
  user: StatsUser;
  year: number;
  state: YearState;
  /**
   * A year with episodes and its share card (`hasShareCard`: finished, or
   * the year in progress from December)
   */
  shareable: boolean;
}>;
