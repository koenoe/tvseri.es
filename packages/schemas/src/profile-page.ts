import * as v from 'valibot';

import type { TasteLevel } from './circle-people';
import type { ListItem } from './list';
import { readonlyArray, readonlyObject } from './readonly';
import { WatchSourceSchema } from './watch-source';

/** A ticket's stub: a premiere leads, then a finale, else an episode */
export const TicketKindSchema = v.picklist([
  'season-premiere',
  'season-finale',
  'episode',
]);

/**
 * A premiere: do all its episodes air at once? An episode: `weekly` when
 * one before it in the season aired on another day. `null` when unknown
 * (and for a finale)
 */
export const TicketReleaseSchema = v.nullable(
  v.picklist(['weekly', 'full-season']),
);

/** Where to watch in the viewer's country, when known */
export const TicketProviderSchema = v.nullable(
  readonlyObject({ logoImage: v.string(), name: v.string() }),
);

/**
 * One finished show that is coming back (Coming up's Later and No date yet
 * rows). A plain object: the calendar's Waiting for row spreads its entries.
 */
export const WaitingForItemSchema = v.object({
  daysToGo: v.optional(v.number()),
  /** When the viewer finished it (ms): the start of the 4px wait line */
  finishedAt: v.optional(v.number()),
  /** `renewed` only: YYYY-MM-DD of the last regular episode to air ("Last aired Sep 2025") */
  lastAired: v.optional(v.string()),
  /**
   * `renewed` only: the coming season's episode count when TMDB lists it
   * without a date ("S03 · 8 episodes listed"); absent when nothing is listed
   */
  listedEpisodes: v.optional(v.number()),
  /**
   * `dated` only: YYYY-MM-DD, the days to it, its episode number and what
   * it is to its season (a show finished mid-season waits for an episode or
   * the finale, not for a season)
   */
  nextDate: v.optional(v.string()),
  nextEpisode: v.optional(v.number()),
  nextKind: v.optional(TicketKindSchema),
  nextSeason: v.number(),
  posterImage: v.string(),
  seriesId: v.number(),
  slug: v.string(),
  /** `dated`: "59 days to go"; `renewed`: coming back, "No date yet" */
  state: v.picklist(['dated', 'renewed']),
  title: v.string(),
});

export type WaitingForItem = Readonly<
  v.InferOutput<typeof WaitingForItemSchema>
>;

const WaitingForSchema = readonlyObject({
  /** Dated first (soonest), then renewed by when each is probably back (`byExpectedReturn`) */
  items: readonlyArray(v.pipe(WaitingForItemSchema, v.readonly())),
});

export type WaitingFor = v.InferOutput<typeof WaitingForSchema>;

/** A show named in the match card or the New to you picks */
export type TasteShow = Readonly<{
  id: number;
  title: string;
  slug: string;
  posterImage: string;
  /**
   * New to you picks only: why the owner has it ("Favourite", "Finished",
   * "Watching" under the poster). Favourites win over finished.
   */
  reason?: 'favourite' | 'finished' | 'watching';
}>;

/** What is next for a shared show, from the show's facts ("You both watch") */
export type SharedShowNext = Readonly<
  | {
      /** "S03 · Thu Jan 7": a later season has a premiere date */
      kind: 'season-premiere';
      season: number;
      /** YYYY-MM-DD */
      date: string;
    }
  | {
      /** "S02E03 · Sun Nov 15": the next episode of the airing season */
      kind: 'episode';
      season: number;
      episode: number;
      date: string;
    }
  | {
      /** "S02 out now": the latest season aired within the last 14 days */
      kind: 'season-out';
      season: number;
    }
>;

export type SharedShow = TasteShow &
  Readonly<{
    /**
     * Strongest first: both favourited ("You both like it"), both stopped
     * ("You both stopped it"), both finished
     * ("You both finished it", "You're both up to date"), anything else
     * shared ("You're both watching")
     */
    relation:
      | 'both-favourite'
      | 'both-stopped'
      | 'both-finished'
      | 'both-watching';
    /**
     * both-finished (each has every aired episode): the show has ended
     * ("You both finished it") or is still running ("You're both up to
     * date"); null for the other relations
     */
    finished: 'ended' | 'up-to-date' | null;
    next: SharedShowNext | null;
    /** The first air year (2019), left out when unknown */
    year?: number;
    /** Regular seasons ("3 seasons"), left out when there are none */
    seasonCount?: number;
    /**
     * The show's first TMDB genre id, left out when it has none. An id, not
     * a name: TMDB's TV genre list is fixed and the web names it, so the
     * match needs no genre list read.
     */
    genreId?: number;
  }>;

/** One side of "Where your tastes split": a genre only one of you watches */
export type TasteSplitGenre = Readonly<{
  genre: string;
  /** TMDB genre id: the row opens its landing */
  genreId: number;
  ownerCount: number;
  viewerCount: number;
}>;

/** `GET /user/:id/match`: the visitor's view of another profile */
export type TasteMatchResponse = Readonly<{
  match: Readonly<{
    /** `null` under 5 shared shows: "Not enough shared yet", an unlit meter */
    level: TasteLevel | null;
    /** Shows in both libraries (watched, watching or favourited) */
    sharedCount: number;
    notEnough: boolean;
    /** Strongest first (both favourited, both stopped, both finished, both watching): the hover and the card links */
    sharedShows: ReadonlyArray<SharedShow>;
  }>;
  /** The profile owner follows the viewer: "Follows you" */
  followsYou: boolean;
  /** The viewer follows the profile owner: Following / Follow */
  following: boolean;
  /** The owner's favourites, finished and in-progress shows that are in none of the viewer's lists (watchlist included), in that order (at most 6); `reason` says which */
  newToYou: ReadonlyArray<TasteShow>;
  /**
   * "Where your tastes split": the owner's biggest genre the viewer
   * has none (or almost none) of, and the viewer's biggest genre the owner
   * has almost none of; null when there is no such genre.
   */
  split: Readonly<{
    theirs: TasteSplitGenre | null;
    yours: TasteSplitGenre | null;
  }>;
}>;

export type CirclePerson = Readonly<{
  id: string;
  username: string;
  level: TasteLevel | null;
}>;

/** A show from your circle you haven't seen ("From your circle") */
export type CirclePick = Readonly<{
  show: TasteShow;
  /** What the people did with it: the card's line ("A favourite of your closest match.") */
  kind: 'favourite' | 'finished';
  /** Closest match first; one or two people */
  people: ReadonlyArray<CirclePerson>;
  /**
   * The show's main genre when you have no show of it, for a door line
   * ("juno's door to anime."); null otherwise
   */
  doorGenre: string | null;
}>;

/** `GET /me/circle`: three picks from the people you follow, closest match first */
export type Circle = Readonly<{
  picks: ReadonlyArray<CirclePick>;
  /** How many people you follow (0: "Nobody in your circle yet") */
  followingCount: number;
}>;

/** What the favourites accordion shows per tile (`?include=facts` on list reads) */
export type ListItemFacts = Readonly<{
  backdropImage: string;
  /** Regular seasons that have started airing (`seasonsOutlook`) */
  seasonCount: number;
  /**
   * The season TMDB lists after the last one to air, for a returning show
   * ("S02 renewed"); null otherwise. Absent from an API older than the field.
   */
  renewedSeason?: number | null;
  /** TMDB type: Miniseries, Scripted... */
  type: string | null;
  /** TMDB status: Ended, Canceled, Returning Series... */
  status: string;
  /** Estimate in minutes (episode runtime × episodes), null when unknown */
  totalRuntime: number | null;
  /** The list owner's own state of the show: "Finished Nov 3", "Watching S02", "Up to date" */
  progress: Readonly<
    | { state: 'finished'; finishedAt: number }
    | { state: 'watching'; season: number }
    | { state: 'up-to-date' }
    | { state: 'none' }
  >;
}>;

/** A list item read with `?include=facts`; `facts` is null when TMDB doesn't know the show */
export type ListItemWithFacts = ListItem &
  Readonly<{ facts: ListItemFacts | null }>;

/** One show in the Season ledger: holes in the record */
export type LedgerShow = Readonly<{
  seriesId: number;
  title: string;
  slug: string;
  posterImage: string;
  /** Regular seasons: the "26 seasons" and the numbered line */
  seasonCount: number;
  missingCount: number;
  /** Only seasons with holes: "3 episodes missing" per season */
  seasons: ReadonlyArray<Readonly<{ season: number; missing: number }>>;
  /** The missing episodes, in order (`GET /me/ledger/:seriesId` names them) */
  episodes: ReadonlyArray<string>;
}>;

/** `GET /me/ledger`: shows with holes, most holes first ("Next: <show>" is the second) */
export type Ledger = Readonly<{
  shows: ReadonlyArray<LedgerShow>;
}>;

export type LedgerEpisode = Readonly<{
  /** `S08E05` */
  code: string;
  season: number;
  episode: number;
  title: string;
  /** YYYY-MM-DD; '' when unknown */
  airDate: string;
}>;

/** `GET /me/ledger/:seriesId`: the missing episodes of one show, named */
export type LedgerDetail = Readonly<{
  seriesId: number;
  episodes: ReadonlyArray<LedgerEpisode>;
}>;

/** Up next / Continue watching: one in-progress show and its next episode */
const UpNextItemSchema = readonlyObject({
  /** YYYY-MM-DD */
  airDate: v.optional(v.string()),
  /**
   * The season was waited for in full and came out in full this day
   * (`YYYY-MM-DD`): "All 10 out today" that day. Absent otherwise, and from
   * older answers.
   */
  allOutOn: v.optional(v.string()),
  /**
   * Every season that is all out by the one rule (`allOutOf`), so a client
   * says "Season finale" after a mark or an unmark without the facts.
   * Absent from older answers: no finale then.
   */
  allOutSeasons: v.optional(readonlyArray(v.number())),
  /**
   * The next episode's season airs weekly: its size and the day all of it
   * is out ("7 of 10 out · all out Dec 18"; null: not dated yet). Absent
   * otherwise, and from older answers.
   */
  binge: v.optional(
    readonlyObject({ count: v.number(), date: v.nullable(v.string()) }),
  ),
  /** `S05E05` */
  code: v.string(),
  episode: v.number(),
  episodeNumbers: v.optional(readonlyArray(v.number())),
  /** Only the first few items carry these (one TMDB season call each) */
  episodeTitle: v.optional(v.string()),
  /**
   * The season's first episode number; absent means 1. TMDB numbers some
   * shows on across seasons (Naruto Shippuden S2 = E33…E53).
   */
  firstEpisodeNumber: v.optional(v.number()),
  /** The episode is the latest one to air: "Latest episode" */
  isLatest: v.boolean(),
  lastWatchedAt: v.nullable(v.number()),
  /** `S02E01` */
  lastWatchedCode: v.nullable(v.string()),
  /** Where the last regular watch came from (sync, Plex, import, here), when known */
  lastWatchedSource: v.optional(WatchSourceSchema),
  nextSeasonTba: v.boolean(),
  /** The next episode still to air: "Next Sun Nov 15", else "Next season TBA" when `nextSeasonTba` */
  nextToAir: v.nullable(
    readonlyObject({
      airDate: v.string(),
      episode: v.number(),
      season: v.number(),
    }),
  ),
  posterImage: v.string(),
  /**
   * The next episode's minutes, and what the season has left ("4 left · 3h
   * 50m"): each episode's own runtime summed, by the show page's rule
   * (`minutesFor` in `@tvseri.es/utils`); null when unknown
   */
  runtime: v.nullable(v.number()),
  season: v.number(),
  /**
   * The season's aired episodes watched or skipped: the line's fill (done
   * counts skips). Optional: the web (Vercel) and the API (Lambda) go live
   * apart in one deploy, so the new web can read an answer without it;
   * nothing caches it longer (`/me/overview` is private, no-store).
   */
  seasonDone: v.optional(v.number()),
  /** The next episode is the season's last and all aired: "Season finale" */
  seasonFinale: v.boolean(),
  /**
   * The season's minutes per episode (index = episode − 1, gaps filled by
   * the same rule, 0 unknown), so a client can sum the time left again
   * after a mark. Absent from older answers.
   */
  seasonRuntimes: v.optional(readonlyArray(v.number())),
  seasonTotal: v.number(),
  /** "1 of 8 watched · 1 to watch" */
  seasonWatched: v.number(),
  seriesId: v.number(),
  slug: v.string(),
  timeLeftMinutes: v.nullable(v.number()),
  title: v.string(),
  toWatch: v.number(),
});

export type UpNextItem = v.InferOutput<typeof UpNextItemSchema>;

/** A season one or two aired episodes from its end ("Almost done") */
const AlmostDoneItemSchema = readonlyObject({
  /** The next to watch */
  code: v.string(),
  episodeNumbers: v.optional(readonlyArray(v.number())),
  /**
   * The season's first episode number; absent means 1. TMDB numbers some
   * shows on across seasons (Naruto Shippuden S2 = E33…E53).
   */
  firstEpisodeNumber: v.optional(v.number()),
  posterImage: v.string(),
  season: v.number(),
  /** Episodes in the season (regular, all aired) */
  seasonTotal: v.number(),
  seriesId: v.number(),
  slug: v.string(),
  /** "52m to finish the season" */
  timeLeftMinutes: v.nullable(v.number()),
  title: v.string(),
  /** 1 or 2 */
  toGo: v.number(),
  /** The season's episode numbers still to watch, wherever they sit (`toGo` of them) */
  unwatchedEpisodes: readonlyArray(v.number()),
});

export type AlmostDoneItem = v.InferOutput<typeof AlmostDoneItemSchema>;

/** An Out now row: a new episode, or a whole season that just finished airing */
const OutNowItemSchema = readonlyObject({
  /** YYYY-MM-DD: when the episode, or the season's last episode, aired */
  airDate: v.string(),
  /** A season cut short: the show was cancelled ("Season 2 complete · cancelled") */
  cancelled: v.optional(v.literal(true)),
  code: v.optional(v.string()),
  /** `episode` rows */
  episode: v.optional(v.number()),
  /** `season-complete` rows: how many are unwatched */
  episodes: v.optional(v.number()),
  kind: v.picklist(['episode', 'season-complete']),
  posterImage: v.string(),
  runtimeMinutes: v.nullable(v.number()),
  season: v.number(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

export type OutNowItem = v.InferOutput<typeof OutNowItemSchema>;

/** "S06 premieres Sun Nov 15" under a Catching up show */
const PremiereRunwaySchema = readonlyObject({
  date: v.string(),
  /** Negative-free: 0 on the day. `out` = the season has premiered already */
  daysToGo: v.number(),
  season: v.number(),
  state: v.picklist(['upcoming', 'out']),
});

export type PremiereRunway = v.InferOutput<typeof PremiereRunwaySchema>;

/** Several aired episodes waiting for one show */
const CatchingUpItemSchema = readonlyObject({
  /** Each of `episodes`' own minutes (`episodeMinutes`), 0 when unknown: a chip's "2h 52m left" */
  episodeRuntimes: readonlyArray(v.number()),
  /** The waiting episodes in order, at most 8 */
  episodes: readonlyArray(v.string()),
  /**
   * The last waiting episode: how far the seasons the run reaches past its
   * eight have aired, so a client whose series read is a day behind counts
   * as many. Absent from older answers.
   */
  lastWaiting: v.optional(v.string()),
  /** Next up: the first of them */
  nextUp: v.string(),
  posterImage: v.string(),
  runtime: v.nullable(v.number()),
  runtimeMinutes: v.nullable(v.number()),
  runway: v.nullable(PremiereRunwaySchema),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
  waiting: v.number(),
});

export type CatchingUpItem = v.InferOutput<typeof CatchingUpItemSchema>;

/** A weekly season's binge day as a ticket carries it (`bingeDayOf`, dated) */
export const AllOutDaySchema = readonlyObject({
  /** The season's size: "All 10 out" */
  count: v.number(),
  /** `YYYY-MM-DD` */
  date: v.string(),
  /** It comes out in a few drops: "In 3 parts" */
  parts: v.optional(v.number()),
});

export type AllOutDay = v.InferOutput<typeof AllOutDaySchema>;

/** A waiting ticket's facts (Coming up, the calendar's binge day) */
const TicketWaitingSchema = readonlyObject({
  /** The binge day it was chosen with, when TMDB moved it (`YYYY-MM-DD`) */
  movedFrom: v.optional(v.string()),
});

/** A ticket in Coming up (the next 30 days) */
const ComingUpItemSchema = readonlyObject({
  /**
   * The day the ticket's season is all out (`bingeDayOf`), for every member:
   * "Weekly until Dec 29" on its tickets, "All 10 out" on the one that day.
   * Absent while that day isn't dated (or the season read failed), and from
   * older answers.
   */
  allOut: v.optional(AllOutDaySchema),
  date: v.string(),
  daysToGo: v.number(),
  episode: v.number(),
  /** A finished show's return: when the viewer finished it (ms), for "Back after 9 months" */
  finishedAt: v.optional(v.number()),
  kind: TicketKindSchema,
  onWatchlist: v.boolean(),
  posterImage: v.string(),
  provider: TicketProviderSchema,
  release: TicketReleaseSchema,
  season: v.number(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
  /**
   * Waiting to binge: this is the season's one ticket, the day
   * all of it is out (the Waiting tag; its size is `allOut`'s)
   */
  waiting: v.optional(TicketWaitingSchema),
});

export type ComingUpItem = v.InferOutput<typeof ComingUpItemSchema>;

/**
 * A season waited for whose binge day is past Coming up's 30 days: a Later
 * row, placed by date among the finished shows' returns (a wait with no
 * binge day yet has none)
 */
const HeldLaterItemSchema = readonlyObject({
  /** The season's size, "all 8 out"; null without its episodes */
  count: v.nullable(v.number()),
  /** The binge day (`YYYY-MM-DD`) */
  date: v.string(),
  posterImage: v.string(),
  season: v.number(),
  seriesId: v.number(),
  /** When the wait was chosen (ms): where the row's line starts */
  since: v.number(),
  slug: v.string(),
  /** The season's premiere while it is still to come (`YYYY-MM-DD`): "Starts Jan 15" */
  starts: v.optional(v.string()),
  title: v.string(),
});

export type HeldLaterItem = v.InferOutput<typeof HeldLaterItemSchema>;

/** In-progress shows not watched for over 3 months: "Still watching?" */
const PausedItemSchema = readonlyObject({
  lastWatchedAt: v.number(),
  lastWatchedCode: v.string(),
  posterImage: v.string(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

export type PausedItem = v.InferOutput<typeof PausedItemSchema>;

/** `GET /me/overview`: every tracker and calendar block of the profile page */
export const OverviewSchema = readonlyObject({
  almostDone: readonlyObject({
    /** The show closest to its season's end, for "Closest is X, 4 episodes to go" (null when none) */
    closest: v.nullable(
      readonlyObject({
        seriesId: v.number(),
        title: v.string(),
        toGo: v.number(),
      }),
    ),
    items: readonlyArray(AlmostDoneItemSchema),
  }),
  catchingUp: readonlyArray(CatchingUpItemSchema),
  /** Soonest first; the first also answers "Next: The Rings of Power, Wed Nov 11" for an empty Out now */
  comingUp: readonlyArray(ComingUpItemSchema),
  /**
   * A show Coming up follows has a date past its 30 days: the calendar has
   * more than Coming up shows. Not in `?view=up-next`.
   */
  datedLater: v.optional(v.boolean()),
  /** Seasons waited for whose binge day is past Coming up's 30 days. Not in `?view=up-next`. */
  heldLater: v.optional(readonlyArray(HeldLaterItemSchema)),
  /**
   * The Season ledger's first series, null when nothing is missing: the page
   * places its blocks before the ledger itself is read. Not in
   * `?view=up-next`.
   */
  ledger: v.optional(
    v.nullable(
      readonlyObject({ missingCount: v.number(), seasonCount: v.number() }),
    ),
  ),
  /** Newest first */
  outNow: readonlyArray(OutNowItemSchema),
  /** Most recently watched first */
  paused: readonlyArray(PausedItemSchema),
  /** Most recently watched first; the first is the sidebar's Up next tile */
  upNext: readonlyArray(UpNextItemSchema),
  /**
   * The finished shows coming back more than 30 days out or undated
   * (computed once per profile view); a show with a season waited for is in
   * `heldLater` or a ticket instead, or nowhere while its binge day isn't
   * dated. Not in `?view=up-next`.
   */
  waitingFor: v.optional(WaitingForSchema),
});

export type Overview = v.InferOutput<typeof OverviewSchema>;
