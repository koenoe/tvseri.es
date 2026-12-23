import type {
  AppHomeSection,
  AppHomeTile,
  NewRelease,
  Premiere,
  TvSeries,
} from '@tvseri.es/schemas';
import { releaseLabel } from '@/components/ticket/ticketText';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { firstGenre } from '@/lib/home/genres';
import { HOME_SUBTITLE, HOME_TITLE, topPicksTitle } from '@/lib/home/homeCopy';
import type { HomeSection } from '@/lib/home/order';
import { pickMeta, pickWhy } from '@/lib/home/pickWhy';
import { kindLabel, ticketDate } from '@/lib/home/premiereFormat';
import { releaseLine } from '@/lib/home/releaseLine';
import { toSlide } from '@/lib/home/slide';

import { appBingeWall } from './homeBingeWall';
import { appCountdown, appStills, appWhatsOn } from './homeCards';
import { factsOf, tile } from './homeTile';

/**
 * Home's sections (`resolveHome`: the page's slots, planned as the page
 * plans them) as the app's answer: each in the words the page draws it
 * with, from the same pure modules.
 */

type Kind = AppHomeSection['kind'];

const spotlightTile = (
  series: TvSeries,
  index: number,
  day: string,
): AppHomeTile => {
  const slide = toSlide(series, index, day);
  return tile(series, {
    color: slide.color,
    ...factsOf(
      ['date', slide.year],
      ['seasons', slide.seasons],
      ['genres', slide.genre],
    ),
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
    ...factsOf(
      ['date', meta.year],
      ['seasons', meta.seasons],
      ['genres', meta.genre],
    ),
    line: pickWhy(series, day, 'dated'),
  });
};

const newThisWeekTile = (release: NewRelease): AppHomeTile =>
  tile(release.series, {
    ...factsOf(['genres', firstGenre(release.series)]),
    label: releaseLine(release),
  });

/** Its countdown ("Tonight", "3 weeks") is the app's, from the air day */
const premiereTile = (premiere: Premiere): AppHomeTile =>
  tile(premiere.series, {
    airDate: premiere.date,
    ...factsOf(
      ['date', ticketDate(premiere.date)],
      ['seasons', releaseLabel(premiere.release)],
    ),
    label: kindLabel(premiere.kind, premiere.seasonNumber),
  });

const titleOf = (kind: Kind, day: string) =>
  kind === 'top-picks' ? topPicksTitle(day) : HOME_TITLE[kind];

const subtitleOf = (kind: Kind): string =>
  Object.hasOwn(HOME_SUBTITLE, kind)
    ? HOME_SUBTITLE[kind as keyof typeof HOME_SUBTITLE]
    : '';

/** What fills a section: a row's tiles, or a card's own part */
type Filling = Readonly<{
  bingeWalls?: AppHomeSection['bingeWalls'];
  countdown?: AppHomeSection['countdown'];
  items?: ReadonlyArray<AppHomeTile>;
  stills?: AppHomeSection['stills'];
  whatsOn?: AppHomeSection['whatsOn'];
}>;

/** A failed read is null: the section's failed state, nothing in it */
const sectionOf = (
  kind: Kind,
  day: string,
  filling: Filling | null,
): AppHomeSection => ({
  bingeWalls: filling?.bingeWalls ?? null,
  countdown: filling?.countdown ?? null,
  failed: filling === null,
  items: [...(filling?.items ?? [])],
  kind,
  stills: filling?.stills ?? null,
  subtitle: subtitleOf(kind),
  title: titleOf(kind, day),
  whatsOn: filling?.whatsOn ?? null,
});

const ready = <T>(
  data: T | Unavailable,
  toTiles: (value: T) => ReadonlyArray<AppHomeTile>,
): Filling | null => (isUnavailable(data) ? null : { items: toTiles(data) });

/**
 * What fills a section the app draws: null for a failed read, undefined
 * for a kind it doesn't draw (yet)
 */
function fillingOf(
  section: HomeSection,
  day: string,
): Filling | null | undefined {
  switch (section.kind) {
    case 'spotlight':
      return ready(section.data, (shows) =>
        shows.map((series, index) => spotlightTile(series, index, day)),
      );
    case 'top-picks':
      return ready(section.data, (shows) =>
        shows.map((series) => tile(series)),
      );
    case 'pick-one':
      return ready(section.data, (shows) =>
        shows.map((series) => pickTile(series, day)),
      );
    case 'binge-wall':
      return isUnavailable(section.data)
        ? null
        : { bingeWalls: section.data.map(appBingeWall) };
    case 'new-this-week':
      return ready(section.data, (releases) => releases.map(newThisWeekTile));
    case 'premieres':
      return ready(section.data, (premieres) => premieres.map(premiereTile));
    case 'stills':
      return isUnavailable(section.data)
        ? null
        : { stills: appStills(section.data) };
    case 'countdown':
      return isUnavailable(section.data)
        ? null
        : { countdown: appCountdown(section.data) };
    case 'whats-on':
      return isUnavailable(section.data)
        ? null
        : { whatsOn: appWhatsOn(section.data) };
    default:
      // the viewer's own rows: `/home/me`'s
      return undefined;
  }
}

/**
 * The kinds the app's answer carries, in the page's order
 */
export function appSections(
  sections: ReadonlyArray<HomeSection>,
  day: string,
): ReadonlyArray<AppHomeSection> {
  return sections.flatMap((section) => {
    const filling = fillingOf(section, day);
    return filling === undefined
      ? []
      : [sectionOf(section.kind as Kind, day, filling)];
  });
}
