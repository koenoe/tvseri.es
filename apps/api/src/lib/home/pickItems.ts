import type { Genre, PickItem, TvSeries } from '@tvseri.es/schemas';

/**
 * TMDB list items carry genre ids without names. An id the genre list doesn't
 * know is left out, so no reason or meta line draws an empty genre (an icon and
 * a lone comma).
 */
export const withGenreNames = (
  series: TvSeries,
  genres: ReadonlyArray<Genre>,
): TvSeries => {
  if (series.genres.every((genre) => genre.name)) {
    return series;
  }
  const byId = new Map(genres.map((genre) => [genre.id, genre]));
  return {
    ...series,
    genres: series.genres.flatMap((genre) => {
      if (genre.name) {
        return [genre];
      }
      const named = byId.get(genre.id);
      return named ? [named] : [];
    }),
  };
};

export const isDrawablePick = (item: PickItem): boolean =>
  item.series.title.trim() !== '' && item.series.posterImage !== '';
