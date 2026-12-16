import type { TvSeries } from '@tvseri.es/schemas';

/** A series named where another of the same title could be meant: "Task (2025)", or the title alone */
export const seriesLabel = (
  title: string,
  year: string | null | undefined,
): string => (year ? `${title} (${year})` : title);

/**
 * A show named where another of the same title could be meant (Not this
 * show: "Task (2025)"): its title and year; "this series" when it can't be read
 */
export const showLabelOf = (
  series: Pick<TvSeries, 'releaseYear' | 'title'> | null,
): string => {
  if (!series) {
    return 'this series';
  }
  return seriesLabel(series.title, series.releaseYear);
};
