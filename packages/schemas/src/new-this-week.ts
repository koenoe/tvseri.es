import type { TvSeries } from './tv-series';

/** One series that premiered (a new one, or a new season) in the last week */
export type NewRelease = Readonly<{
  /**
   * Of the season that premiered, as counted when the list was built; absent
   * when TMDB doesn't say
   */
  episodes?: Readonly<{ out: number; total: number }>;
  /** Absent when unknown, as `episodes` is while a read of the facts fails */
  network?: string;
  /** The season that premiered: 1 for a new series */
  seasonNumber: number;
  /**
   * With a backdrop, a poster and the backdrop's colour, and a
   * `titleTreatmentImage` when TMDB has one
   */
  series: TvSeries;
}>;

/**
 * `GET /home/new-this-week?date=`: the twelve most popular series that
 * premiered in the week up to `date`: those on a streaming service first
 * (`isServiceNetwork`), the most popular first in each part.
 */
export type NewThisWeek = Readonly<{
  /** `YYYY-MM-DD` the list was built for (an older day while it stands in) */
  date: string;
  items: ReadonlyArray<NewRelease>;
}>;
