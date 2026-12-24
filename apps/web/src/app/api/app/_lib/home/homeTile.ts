import type { AppHomeTile, TvSeries } from '@tvseri.es/schemas';

import { FACT_ICON } from '@/components/ui/meta/factIcon';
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
  lead: false,
  line: '',
  logo: series.titleTreatmentImage ?? '',
  logoRatio: logoRatioOf(series),
  meta: [],
  network: null,
  poster: series.posterImage,
  title: series.title,
  ...parts,
});
