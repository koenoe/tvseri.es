import type {
  AppHomeSection,
  AppHomeTile,
  NewRelease,
  Premiere,
  TvSeries,
} from '@tvseri.es/schemas';

import type { HomeSection } from '@/app/(site)/_home/data/order';
import { firstGenre } from '@/app/(site)/_home/genres';
import {
  HOME_SUBTITLE,
  HOME_TITLE,
  topPicksTitle,
} from '@/app/(site)/_home/homeCopy';
import { releaseLine } from '@/app/(site)/_home/new-this-week/releaseLine';
import { pickMeta, pickWhy } from '@/app/(site)/_home/pick/pickWhy';
import { kindLabel, ticketDate } from '@/app/(site)/_home/premieres/format';
import { toSlide } from '@/app/(site)/_home/spotlight/slide';
import { releaseLabel } from '@/components/ticket/ticketText';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';

/**
 * Home's sections (`resolveHome`: the page's slots, planned as the page
 * plans them) as the app's answer: each in the words the page draws it
 * with, from the same pure modules.
 */

type Kind = AppHomeSection['kind'];

/** The meta line's parts that have a value (the page draws no empty one) */
const factsOf = (...facts: ReadonlyArray<string | null | undefined>) =>
  facts.filter((fact): fact is string => !!fact);

const tile = (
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
  poster: series.posterImage,
  title: series.title,
  ...parts,
});

const spotlightTile = (
  series: TvSeries,
  index: number,
  day: string,
): AppHomeTile => {
  const slide = toSlide(series, index, day);
  return tile(series, {
    color: slide.color,
    facts: factsOf(slide.year, slide.seasons, slide.genre),
    label: slide.rank,
    line: slide.hook,
  });
};

/**
 * The pick's why names a premiere's date rather than its day from today
 * ("tonight"): the app may show the answer on another day
 */
const pickTile = (series: TvSeries, day: string): AppHomeTile => {
  const meta = pickMeta(series);
  return tile(series, {
    facts: factsOf(meta.year, meta.seasons, meta.genre),
    line: pickWhy(series, day, 'dated'),
  });
};

const newThisWeekTile = (release: NewRelease): AppHomeTile =>
  tile(release.series, {
    facts: factsOf(firstGenre(release.series)),
    label: releaseLine(release),
  });

/** Its countdown ("Tonight", "3 weeks") is the app's, from the air day */
const premiereTile = (premiere: Premiere): AppHomeTile =>
  tile(premiere.series, {
    airDate: premiere.date,
    facts: factsOf(ticketDate(premiere.date), releaseLabel(premiere.release)),
    label: kindLabel(premiere.kind, premiere.seasonNumber),
  });

const titleOf = (kind: Kind, day: string) =>
  kind === 'top-picks' ? topPicksTitle(day) : HOME_TITLE[kind];

const subtitleOf = (kind: Kind): string =>
  Object.hasOwn(HOME_SUBTITLE, kind)
    ? HOME_SUBTITLE[kind as keyof typeof HOME_SUBTITLE]
    : '';

const sectionOf = (
  kind: Kind,
  day: string,
  items: ReadonlyArray<AppHomeTile> | null,
): AppHomeSection => ({
  failed: items === null,
  items: items ? [...items] : [],
  kind,
  subtitle: subtitleOf(kind),
  title: titleOf(kind, day),
});

/** A failed read is null: the section's failed state */
const ready = <T>(
  data: T | Unavailable,
  toTiles: (value: T) => ReadonlyArray<AppHomeTile>,
): ReadonlyArray<AppHomeTile> | null =>
  isUnavailable(data) ? null : toTiles(data);

/** The tiles of a section the app draws; undefined for a kind it doesn't yet */
function tilesOf(
  section: HomeSection,
  day: string,
): ReadonlyArray<AppHomeTile> | null | undefined {
  switch (section.kind) {
    case 'spotlight':
      return ready(section.data, (shows) =>
        shows.map((series, index) => spotlightTile(series, index, day)),
      );
    case 'top-picks':
    case 'hidden-gems':
      return ready(section.data, (shows) =>
        shows.map((series) => tile(series)),
      );
    case 'pick-one':
      return ready(section.data, (shows) =>
        shows.map((series) => pickTile(series, day)),
      );
    case 'new-this-week':
      return ready(section.data, (releases) => releases.map(newThisWeekTile));
    case 'premieres':
      return ready(section.data, (premieres) => premieres.map(premiereTile));
    default:
      // TODO(app home): the day's feature and toy, and the viewer's own rows
      return undefined;
  }
}

/** The kinds the app's answer carries, in the page's order */
export function appSections(
  sections: ReadonlyArray<HomeSection>,
  day: string,
): ReadonlyArray<AppHomeSection> {
  return sections.flatMap((section) => {
    const tiles = tilesOf(section, day);
    return tiles === undefined
      ? []
      : [sectionOf(section.kind as Kind, day, tiles)];
  });
}
