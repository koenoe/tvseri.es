import type { AppHomeTile, TvSeries } from '@tvseri.es/schemas';
import { knownColorOrEmpty } from '@tvseri.es/utils';

import { FACT_ICON } from '@/components/ui/meta/factIcon';
import { firstGenre } from '@/lib/home/genres';
import { showSeasons, showYears } from '@/lib/home/showFacts';
import { logoRatioOf } from '@/lib/home/slide';

type FactKind = AppHomeTile['meta'][number]['kind'];

/**
 * The meta line's parts that have a value (the page draws no empty one),
 * as words and with each one's kind and icon
 */
export const factsOf = (
  ...facts: ReadonlyArray<readonly [FactKind, string | null | undefined]>
): Pick<AppHomeTile, 'facts' | 'meta'> => {
  const meta = facts.flatMap(([kind, text]) =>
    text ? [{ icon: FACT_ICON[kind], kind, text }] : [],
  );
  return { facts: meta.map(({ text }) => text), meta };
};

/** What a tile takes from a series: What to binge sends no more than this */
type TileSeries = Pick<
  TvSeries,
  | 'backdropImage'
  | 'id'
  | 'posterImage'
  | 'title'
  | 'titleTreatmentAspectRatio'
  | 'titleTreatmentImage'
> &
  Partial<Pick<TvSeries, 'hasAired'>>;

/** A series as a Home tile: a row fills the parts it draws */
export const tile = (
  series: TileSeries,
  parts: Partial<AppHomeTile> = {},
): AppHomeTile => ({
  airDate: '',
  backdrop: series.backdropImage ?? '',
  color: '',
  facts: [],
  // What to binge's have: only seasons that are all out are on it
  hasAired: series.hasAired ?? true,
  id: series.id,
  label: '',
  line: '',
  logo: series.titleTreatmentImage ?? '',
  logoRatio: logoRatioOf(series),
  meta: [],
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
    color: knownColorOrEmpty(series.backdropColor),
    ...factsOf(
      ['date', showYears(series)],
      ['seasons', showSeasons(series)],
      ['genres', firstGenre(series)],
    ),
    ...parts,
  });
