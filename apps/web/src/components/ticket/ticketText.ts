import { type ComingUpItem, episodeCode } from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';
import { countdownOf, stubUnit } from '@/lib/format/countdown';
import {
  allOutLabel,
  movedFromText,
  partsText,
  weeklyUntilText,
} from '@/lib/series/bingeCopy';

/**
 * The ticket stub: "2 DAYS", "3 WEEKS", "4 MONTHS" (the shared `countdownOf`
 * rule); "AIRED" on a calendar day that has passed
 */
export function countdown(
  daysToGo: number,
): Readonly<{ n: string; unit: string }> {
  if (daysToGo < 0) {
    return { n: '', unit: 'Aired' };
  }
  const { count, unit } = countdownOf(daysToGo);
  if (unit === 'today') {
    return { n: '', unit: 'Today' };
  }
  return { n: String(count), unit: stubUnit(count, unit) };
}

export type TicketText = Readonly<{
  kind: 'premiere' | 'finale' | 'episode';
  /** The code badge (episodes and finales; premieres name the season instead) */
  badge: string | null;
  /** "Season 3 premiere" (pink) / "Season finale" (cyan) */
  label: string | null;
  /** "Weekly until Dec 29", "Weekly", "Full season", "Back after 9 months" */
  note: string | null;
}>;

type TicketExtras = Readonly<{
  /** A caught-up series' wait (from catching up to its return), for "Back after 9 months" */
  backAfterMonths?: number | null;
  /** The code as the API spells it (a show numbered on across seasons) */
  code?: string;
  /** How many of the show's episodes air that day (the calendar's tickets) */
  episodes?: number;
}>;

/**
 * A premiere's words, one place for every premiere: "Season 3 premiere";
 * "Series premiere" for a new show's first (`null`)
 */
export const premiereLabel = (season: number | null) =>
  season === null ? 'Series premiere' : `Season ${season} premiere`;

/** How a season comes out, every ticket's word: "Weekly", "Full season" */
export const releaseLabel = (release: ComingUpItem['release']) =>
  release === 'weekly'
    ? 'Weekly'
    : release === 'full-season'
      ? 'Full season'
      : null;

/** How the season comes out: "Weekly until Dec 29" once its end is dated */
const releaseText = (item: ComingUpItem) =>
  item.release === 'weekly' && item.allOut
    ? weeklyUntilText(item.allOut.date)
    : releaseLabel(item.release);

/**
 * A calendar ticket that holds more than one episode says so: "Full season ·
 * all 6", or "2 episodes". The ticket of the day all of a weekly season is out
 * leads with "All 10 out", for every member (and the one ticket of a season
 * waited for).
 */
export function ticketText(
  item: ComingUpItem,
  { backAfterMonths = null, code, episodes = 1 }: TicketExtras = {},
): TicketText {
  const several =
    episodes <= 1
      ? null
      : item.release === 'full-season'
        ? `Full season · all ${episodes}`
        : `${episodes} episodes`;
  const back =
    backAfterMonths && backAfterMonths > 0
      ? `Back after ${plural(backAfterMonths, 'month')}`
      : null;
  const badge =
    code ??
    episodeCode({
      episodeNumber: item.episode,
      seasonNumber: item.season,
    });
  if (item.kind === 'season-premiere') {
    return {
      badge: null,
      kind: 'premiere',
      label: premiereLabel(item.season),
      note: several ?? releaseText(item) ?? back,
    };
  }
  const { allOut } = item;
  if (allOut?.date === item.date) {
    // the label slot (never dropped) answers when all of it is out; the
    // note drops first on a phone
    return {
      badge,
      kind: 'finale',
      label: allOutLabel(allOut.count),
      note: allOutNote(allOut.parts, item.waiting?.movedFrom),
    };
  }
  if (item.kind === 'season-finale') {
    return { badge, kind: 'finale', label: 'Season finale', note: several };
  }
  return {
    badge,
    kind: 'episode',
    label: null,
    note: several ?? releaseText(item),
  };
}

/** The all-out ticket's note: its drops, where TMDB moved its day from, else the finale */
const allOutNote = (parts: number | undefined, moved: string | undefined) => {
  if (parts) {
    return partsText(parts);
  }
  return moved ? movedFromText(moved) : 'Season finale';
};

/** Whole months between catching up on a series and its return */
export function monthsBetween(from: number, to: string): number {
  const end = Date.parse(to);
  return Math.max(0, Math.round((end - from) / (30.44 * 86_400_000)));
}
