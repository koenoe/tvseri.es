import 'server-only';

import type { AiringBinge, AppSeason } from '@tvseri.es/schemas';

import { nextEpisode } from '@/lib/marking/progress';
import type { SeriesBase } from '@/lib/marking/types';
import { waitingIn } from '@/lib/series/binge';
import {
  PLACEHOLDER_FACTS,
  seasonFacts,
  withBinge,
} from '@/lib/series/episodes/facts';
import {
  fallbackRuntime,
  markEpisodes,
  weightOf,
} from '@/lib/series/episodes/marks';
import { seasonName } from '@/lib/series/episodes/panelRows';
import {
  focusContext,
  INITIAL_WALL_VIEW,
  planWall,
  stackLine,
  stackTitle,
  type WallSlot,
} from '@/lib/series/episodes/wall';
import type { ShowSeasonEpisodes } from '@/lib/series/seasonEpisodes';
import type { ShowSeason } from '@/lib/series/showSummary';

import { toTile } from './tiles';

/** Every open episode at once: the app folds them itself, by `fold` */
const EXPANDED = { expanded: true, openStacks: new Set<number>() } as const;

type WatchedItem = NonNullable<AppSeason['watched']>['items'][number];

type OpenSlot = Extract<WallSlot, { kind: 'unwatched' | 'upcoming' }>;

const isOpen = (slot: WallSlot): slot is OpenSlot =>
  slot.kind === 'unwatched' || slot.kind === 'upcoming';

/**
 * "Show all N episodes" and how many open tiles each width shows before it,
 * read from the web's folded plan: wide as its desktop (6), narrow as its
 * phone (1); null when the season shows whole
 */
function foldOf(slots: ReadonlyArray<WallSlot>): AppSeason['fold'] {
  const more = slots.find((slot) => slot.kind === 'more');
  if (more?.kind !== 'more' || more.phoneLabel === null) {
    return null;
  }
  const open = slots.filter(isOpen);
  return {
    label: more.phoneLabel,
    narrow: open.filter((slot) => !slot.phoneHidden).length,
    wide: more.label === null ? null : open.length,
  };
}

function watchedOf(slots: ReadonlyArray<WallSlot>): AppSeason['watched'] {
  const heading = slots.find((slot) => slot.kind === 'heading');
  if (heading?.kind !== 'heading') {
    return null;
  }
  const items = slots.flatMap((slot): ReadonlyArray<WatchedItem> => {
    if (slot.kind === 'compact') {
      return [{ episode: toTile(slot.item), kind: 'episode', stack: null }];
    }
    if (slot.kind === 'stack') {
      return [
        {
          episode: null,
          kind: 'stack',
          stack: {
            episodes: slot.items.map(toTile),
            line: stackLine(slot.items),
            title: stackTitle(slot.items),
          },
        },
      ];
    }
    return [];
  });
  return { heading: heading.label, items };
}

type Input = Readonly<{
  binge: AiringBinge | null;
  episodes: ShowSeasonEpisodes;
  /** The marks are a viewer's: the facts say "4 of 10 watched", their wait shows */
  personal: boolean;
  season: ShowSeason;
  view: SeriesBase;
}>;

/**
 * The season header and Focus wall for the viewer, by the page's rules:
 * the marks (`markEpisodes`), the facts with the binge day and their wait
 * (`SeasonHeader`), and the wall's slots (`planWall`)
 */
export function toAppSeason({
  binge,
  episodes,
  personal,
  season,
  view,
}: Input): AppSeason {
  const { seasonNumber } = season;
  const marked = markEpisodes(
    view,
    seasonNumber,
    episodes.episodes,
    nextEpisode(view),
  );
  const seasonBinge = binge?.season === seasonNumber ? binge : null;
  const facts = season.placeholder
    ? PLACEHOLDER_FACTS
    : withBinge(
        seasonFacts(marked, season.airDate, personal),
        seasonBinge,
        personal ? waitingIn(seasonBinge, view.prefs?.waitSeason) : null,
      );
  const all = planWall(marked, EXPANDED).slots;
  // the season line's widths, as the page's line weighs them (`lineGeometry`)
  const fallback = fallbackRuntime(episodes.episodes);
  const focus = all.find((slot) => slot.kind === 'focus');
  return {
    facts: {
      binge: facts.binge,
      count: facts.count,
      date: facts.date,
      last: facts.last && { kind: facts.last.kind, text: facts.last.text },
      skipped: facts.skipped,
    },
    focus:
      focus?.kind === 'focus'
        ? {
            description: focus.item.episode.description ?? '',
            episode: toTile(focus.item),
            left: focusContext(focus, seasonNumber),
          }
        : null,
    fold: foldOf(planWall(marked, INITIAL_WALL_VIEW).slots),
    line: marked.map(({ episode, mark }) => ({
      episodeNumber: episode.episodeNumber,
      mark,
      weight: weightOf(episode, fallback),
    })),
    name: seasonName(seasonNumber),
    number: seasonNumber,
    open: all.filter(isOpen).map((slot) => toTile(slot.item)),
    watched: watchedOf(all),
  };
}
