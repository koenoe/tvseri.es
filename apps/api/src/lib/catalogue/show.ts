import type {
  PreferredImages,
  TmdbTvSeriesImages,
  TvSeries,
} from '@tvseri.es/schemas';
import {
  buildBackdropImageUrl,
  buildTitleTreatmentImageUrl,
} from '@tvseri.es/utils';
import { findPreferredImages } from '@/lib/db/preferredImages';
import detectDominantColorFromImage, {
  detectDominantColorsFromImages,
} from '@/lib/detectDominantColorFromImage';
import { detectLogoSilhouette } from '@/lib/detectLogoSilhouette';
import { readPreferredImages } from '@/lib/preferredBackdrops';
import { readStoredRuntimes, storedListings } from '@/lib/seriesRuntimes';
import {
  logoAspectRatio,
  normalizeTvSeries,
  textlessPosterImage,
  topCastNames,
} from '@/lib/tmdb/helpers';
import { fetchRawTvSeries, fetchTvSeriesForPage } from '@/lib/tmdb/series';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { mapSettled } from '@/utils/limit';
import { logWarn } from '@/utils/logWarn';

/** `images`: the show's TMDB images, where a picked logo's aspect ratio is. */
const withPreferredImages = (
  tvSeries: TvSeries,
  preferredImages: PreferredImages | null | undefined,
  backdropColor: string | undefined,
  images: TmdbTvSeriesImages | undefined,
): TvSeries => {
  if (preferredImages?.backdropImagePath) {
    const { titleTreatmentImagePath } = preferredImages;
    return {
      ...tvSeries,
      backdropColor: preferredImages.backdropColor,
      backdropImage: buildBackdropImageUrl(preferredImages.backdropImagePath),
      ...(titleTreatmentImagePath && {
        titleTreatmentAspectRatio: logoAspectRatio(
          images,
          titleTreatmentImagePath,
        ),
        titleTreatmentImage: buildTitleTreatmentImageUrl(
          titleTreatmentImagePath,
        ),
      }),
      // The text title: the show's name in the display type, no logo
      ...(preferredImages.titleTreatment === 'text' && {
        titleTreatmentAspectRatio: undefined,
        titleTreatmentImage: undefined,
      }),
    };
  }

  if (tvSeries.backdropPath) {
    return {
      ...tvSeries,
      backdropColor: backdropColor ?? tvSeries.backdropColor,
    };
  }

  return tvSeries;
};

const withLogoSilhouette = (
  tvSeries: TvSeries,
  logoSilhouette: boolean | undefined,
): TvSeries =>
  tvSeries.network && logoSilhouette !== undefined
    ? { ...tvSeries, network: { ...tvSeries.network, logoSilhouette } }
    : tvSeries;

const backdropToDetect = (
  tvSeries: TvSeries,
  preferredImages: PreferredImages | null | undefined,
) =>
  preferredImages?.backdropImagePath
    ? undefined
    : tvSeries.backdropPath || undefined;

type ShowOptions = Readonly<{
  /**
   * TMDB's text-free backdrop and logo (one more TMDB call), with the admin's
   * picks over them: for what draws the show's artwork
   */
  artwork?: boolean;
  /**
   * The backdrop's dominant colour and, for one show, whether its network's
   * logo reads as a white silhouette (image checks, stored per image), with
   * the admin's picks: for pages drawn in the show's colour
   */
  colour?: boolean;
}>;

/**
 * Undefined when TMDB doesn't know it. Without options only the details
 * and stored numbering are needed, saving artwork and colour lookups.
 */
export async function getShow(
  id: number,
  { artwork = false, colour = false }: ShowOptions = {},
): Promise<TvSeries | undefined> {
  if (!artwork && !colour) {
    const [series, stored] = await Promise.all([
      fetchRawTvSeries(id),
      readStoredRuntimes([id]),
    ]);
    return series
      ? normalizeTvSeries(series, storedListings(stored, id))
      : undefined;
  }

  const [series, preferredImages, stored] = await Promise.all([
    fetchTvSeriesForPage(id, { images: artwork }),
    findPreferredImages(id),
    readStoredRuntimes([id]),
  ]);
  if (!series) {
    return undefined;
  }

  const tvSeries = normalizeTvSeries(series, storedListings(stored, id));
  const backdropPath = colour
    ? backdropToDetect(tvSeries, preferredImages)
    : undefined;
  const networkLogoPath = colour ? series.networks?.[0]?.logo_path : undefined;
  const [backdropColor, logoSilhouette] = await Promise.all([
    backdropPath
      ? detectDominantColorFromImage({ path: backdropPath, size: 'w780' })
      : undefined,
    networkLogoPath ? detectLogoSilhouette(networkLogoPath) : undefined,
  ]);

  return withPreferredImages(
    withLogoSilhouette(tvSeries, logoSilhouette),
    preferredImages,
    backdropColor,
    series.images,
  );
}

type ShowListOptions = ShowOptions &
  Readonly<{
    /** The top three cast (`topCast`, in the same TMDB call): the hook line */
    cast?: boolean;
    /**
     * With `artwork` (the same TMDB call): `posterImage` is the poster without
     * words, '' when there is none, for a picture the title is drawn over
     */
    textlessPoster?: boolean;
  }>;

/**
 * In order; shows TMDB doesn't know are dropped, more than 10% failures throw
 * (see mapSettled). Picks and colours are read in one batch each; colours are
 * best-effort (without them a show keeps its default colour), and no network
 * logo is checked.
 */
export async function getShows(
  ids: ReadonlyArray<number>,
  {
    artwork = false,
    cast = false,
    colour = false,
    textlessPoster = false,
  }: ShowListOptions = {},
): Promise<TvSeries[]> {
  const picks = artwork || colour;
  const stored = readStoredRuntimes(ids);
  const [fetched, preferredImagesById] = await Promise.all([
    mapSettled(
      ids,
      async (id) => {
        const series = await fetchRawTvSeries(id, {
          credits: cast,
          images: artwork,
        });
        return (
          series && {
            images: series.images,
            series: {
              ...normalizeTvSeries(series, storedListings(await stored, id)),
              ...(cast && { topCast: topCastNames(series.credits) }),
              ...(textlessPoster && {
                posterImage: textlessPosterImage(series.images),
              }),
            } satisfies TvSeries,
          }
        );
      },
      TMDB_CONCURRENCY,
    ),
    picks
      ? readPreferredImages(ids)
      : new Map<number, PreferredImages | null | undefined>(),
  ]);

  if (!picks) {
    return fetched.map(({ series }) => series);
  }

  const backdropColors = colour
    ? await detectDominantColorsFromImages({
        paths: fetched.flatMap(({ series }) => {
          const path = backdropToDetect(
            series,
            preferredImagesById.get(series.id),
          );
          return path ? [path] : [];
        }),
        size: 'w780',
      }).catch((error: unknown) => {
        logWarn(
          'Batched dominant colours read failed, continuing without them',
          error,
        );
        return new Map<string, string>();
      })
    : new Map<string, string>();

  return fetched.map(({ images, series }) =>
    withPreferredImages(
      series,
      preferredImagesById.get(series.id),
      series.backdropPath ? backdropColors.get(series.backdropPath) : undefined,
      images,
    ),
  );
}
