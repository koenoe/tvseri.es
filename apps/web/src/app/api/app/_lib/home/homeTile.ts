import type { AppHomeTile, TvSeries } from '@tvseri.es/schemas';
import { isKnownColor } from '@tvseri.es/utils';

import { firstGenre } from '@/lib/home/genres';
import { showSeasons, showYears } from '@/lib/home/showFacts';
import { logoRatioOf } from '@/lib/home/slide';

/** The meta line's parts that have a value (the page draws no empty one) */
export const factsOf = (...facts: ReadonlyArray<string | null | undefined>) =>
  facts.filter((fact): fact is string => !!fact);

/** A series as a Home tile: a row fills the parts it draws */
export const tile = (
  series: TvSeries,
  parts: Partial<AppHomeTile> = {},
): AppHomeTile => ({
  airDate: '',
  backdrop: series.backdropImage ?? '',
  color: '',
  facts: [],
  id: series.id,
  label: '',
  line: '',
  logo: series.titleTreatmentImage ?? '',
  logoRatio: logoRatioOf(series),
  poster: series.posterImage,
  title: series.title,
  ...parts,
});

/**
 * A series as a feature or toy draws it: the show facts (`ShowMeta`: its
 * years, seasons and first genre) and its picture's colour, which the web
 * mixes half with black as the shade under its words (`pictureShade`)
 */
export const showTile = (
  series: TvSeries,
  parts: Partial<AppHomeTile> = {},
): AppHomeTile =>
  tile(series, {
    color: isKnownColor(series.backdropColor)
      ? series.backdropColor.toLowerCase()
      : '',
    facts: factsOf(showYears(series), showSeasons(series), firstGenre(series)),
    ...parts,
  });
