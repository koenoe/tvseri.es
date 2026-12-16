import * as v from 'valibot';

import { SetupPartSchema } from '../user';
import { AppSettingsServiceSchema } from './settings';

/**
 * The welcome after sign-up and the Finish setting up row, one shape for
 * the web page and the app: the server words every step, answer, hint and
 * empty state (`lib/welcome/copy.ts` on the web), picks the suggestions and
 * words each tile's state, so the app keeps only its native toolbar labels.
 */

/** One part's place in the row's bars */
const AppSetupBarSchema = v.strictObject({
  done: v.boolean(),
  part: SetupPartSchema,
});

/** An empty state on Home that leads into one step of the welcome */
const AppSetupEmptySchema = v.strictObject({
  action: v.string(),
  body: v.string(),
  part: SetupPartSchema,
  title: v.string(),
});

/**
 * A streaming service in the card's art, as Settings lists it (TMDB's name
 * and logo), `picked` only when it is one of the member's own services
 */
const AppSetupServiceSchema = v.strictObject({
  ...AppSettingsServiceSchema.entries,
  picked: v.boolean(),
});

export type AppSetupService = v.InferOutput<typeof AppSetupServiceSchema>;

/**
 * Finish setting up, while the member has no connected app (a sync or
 * Plex) and hasn't chosen Skip & finish: the row on Home and the profile,
 * the account menu's item and the empty states that lead back into the
 * welcome. null once hidden.
 */
export const AppSetupSchema = v.strictObject({
  /** Step-specific CTA label, e.g. "Add series", "Connect a service" */
  action: v.string(),
  bars: v.array(AppSetupBarSchema),
  /** Short explanation of what the next step unlocks */
  body: v.string(),
  /** "2 of 5" */
  count: v.string(),
  doneCount: v.number(),
  empty: v.strictObject({
    thisWeek: AppSetupEmptySchema,
  }),
  /** Current username shown in the username preview stage (when known) */
  handle: v.nullable(v.string()),
  /** Next step headline, e.g. "Say what you’re watching" */
  heading: v.string(),
  /** "What you’re watching next · 2 of 5 done" */
  line: v.string(),
  /** The first open part: where the CTA opens the welcome */
  next: SetupPartSchema,
  /** Up to 3 poster URLs for the Watching / Watched preview stage */
  posters: v.array(v.string()),
  /**
   * The preview art: the username stage's address ("tvseri.es/u/", `you`
   * until the handle is known, `available` under it), the watching stage's
   * sample episode `code`, and the services the services and history
   * stages draw (empty on the other steps, or when none could be read)
   */
  preview: v.strictObject({
    address: v.string(),
    available: v.string(),
    code: v.string(),
    services: v.array(AppSetupServiceSchema),
    you: v.string(),
  }),
  /** "Finish setting up" */
  title: v.string(),
  total: v.number(),
});

export type AppSetup = v.InferOutput<typeof AppSetupSchema>;

/** A step's title and its line under it */
const AppHeadSchema = v.strictObject({
  body: v.string(),
  title: v.string(),
});

/** Today's top series: Home's Spotlight pick, or the top one on the picked services */
export const AppWelcomeTopSchema = v.strictObject({
  backdrop: v.string(),
  backdropColor: v.nullable(v.string()),
  /** "Today’s top series" or "Today’s top on your services" */
  label: v.string(),
  seriesId: v.number(),
  title: v.string(),
});

export type AppWelcomeTop = v.InferOutput<typeof AppWelcomeTopSchema>;

/**
 * Where the viewer stands with a suggested series, worded: "Up to
 * S02E05", "Just started", "Seen it all", "Up to date", "Watchlist", or in
 * the watched step a season stop ("Up to S2"). null: not picked
 */
export const AppWelcomeStateSchema = v.nullable(
  v.strictObject({
    kind: v.picklist(['finished', 'up-to-date', 'watching', 'watchlist']),
    label: v.string(),
  }),
);

export type AppWelcomeState = v.InferOutput<typeof AppWelcomeStateSchema>;

/** One poster in a step's grid */
export const AppWelcomeTileSchema = v.strictObject({
  backdropColor: v.nullable(v.string()),
  poster: v.nullable(v.string()),
  /** No episode out yet: only the watchlist, with its first air day ("Dec 18") */
  premiere: v.nullable(v.string()),
  /** Aired regular seasons when known; null when unknown */
  seasons: v.nullable(v.number()),
  seriesId: v.number(),
  slug: v.string(),
  state: AppWelcomeStateSchema,
  /** Under the title: the service it streams on, or the release year on search results */
  subline: v.nullable(v.string()),
  title: v.string(),
});

export type AppWelcomeTile = v.InferOutput<typeof AppWelcomeTileSchema>;

/** The lists a step's grid can show */
export const WELCOME_LISTS = [
  'watching',
  'top-rated',
  'trending',
  'on-your-services',
] as const;

export const WelcomeListSchema = v.picklist(WELCOME_LISTS);

export type WelcomeList = v.InferOutput<typeof WelcomeListSchema>;

/**
 * `GET /api/app/welcome/suggestions?list=&page=` (or `?q=` to search): one
 * page of a step's grid, each tile with the viewer's state. `top` on the
 * watching list's first page only
 */
export const AppWelcomeSuggestionsSchema = v.strictObject({
  items: v.array(AppWelcomeTileSchema),
  /** The page Show more asks for; null at the end ("That’s all we suggest here…") */
  nextPage: v.nullable(v.number()),
  top: v.nullable(AppWelcomeTopSchema),
});

export type AppWelcomeSuggestions = v.InferOutput<
  typeof AppWelcomeSuggestionsSchema
>;

/**
 * `GET /api/app/welcome/states?ids=`: the tiles' states again after a mark,
 * one per id in the asked order
 */
export const AppWelcomeStatesSchema = v.strictObject({
  states: v.array(
    v.strictObject({ seriesId: v.number(), state: AppWelcomeStateSchema }),
  ),
});

export type AppWelcomeStates = v.InferOutput<typeof AppWelcomeStatesSchema>;

/** A grid tab in the watched step */
const AppWelcomeTabSchema = v.strictObject({
  label: v.string(),
  list: WelcomeListSchema,
});

/**
 * The welcome's words and the member's starting point. `steps` is the
 * flow's order; a client draws the steps it knows in that order.
 */
export const AppWelcomeSchema = v.strictObject({
  actions: v.strictObject({
    back: v.string(),
    continue: v.string(),
    /** "Continue with {n}": `{n}` is the count */
    continueWith: v.string(),
    done: v.string(),
    /** "Done for now": the last step's primary with nothing connected */
    doneForNow: v.string(),
    /** "Skip & finish": ends the welcome for good without connecting */
    finishWithoutConnecting: v.string(),
    later: v.string(),
    /** Over the steps while the device is offline */
    offline: v.string(),
    skip: v.string(),
    /** "Step {n} of {total}": the indicator's label */
    step: v.string(),
  }),
  /** The grids' shared words */
  grid: v.strictObject({
    end: v.string(),
    /** "No series called “{q}”" */
    noResults: v.string(),
    noResultsBody: v.string(),
    search: v.string(),
    showMore: v.string(),
  }),
  history: v.strictObject({
    ...AppHeadSchema.entries,
    /** The website link (the app names no services) */
    link: v.strictObject({
      path: v.string(),
      subtitle: v.string(),
      title: v.string(),
    }),
    /** "On your profile so far · {n}": the rail of what the steps picked */
    onProfile: v.string(),
    /** Streaming services shown before "More services", in the connect order */
    shown: v.pipe(v.number(), v.integer(), v.minValue(1)),
  }),
  intro: v.strictObject({ ...AppHeadSchema.entries, start: v.string() }),
  /**
   * Where the member is (`code`, ISO 3166-1 alpha-2: what the suggestions
   * are asked for) and the services step's region line
   */
  region: v.strictObject({
    change: v.string(),
    /** "Change region, currently {country}", for assistive tech */
    changeLabel: v.string(),
    code: v.string(),
    /** After a region switch left picked services out: `{services}`, `{country}` */
    dropped: v.strictObject({ many: v.string(), one: v.string() }),
    failed: v.string(),
    /** `{origin}` in `line` when the member chose the region */
    fromAccount: v.string(),
    /** `{origin}` in `line` when the region was guessed */
    fromDevice: v.string(),
    /** "Services in {country} · {origin}" */
    line: v.string(),
    /** The picker's title when the region has no services of its own */
    popular: v.string(),
  }),
  /** A grid's search and loading, as it goes */
  search: v.strictObject({
    /** The search field's clear button, for assistive tech */
    clear: v.string(),
    error: v.string(),
    errorBody: v.string(),
    /** Show more failed */
    moreFailed: v.string(),
    offline: v.string(),
    offlineBody: v.string(),
    /** "1 result": one search result */
    result: v.string(),
    /** "{n} results": any other count */
    results: v.string(),
    retry: v.string(),
    searching: v.string(),
    suggestionsFailed: v.string(),
  }),
  services: v.strictObject({
    ...AppHeadSchema.entries,
    none: v.string(),
    /** "{n} picked" */
    picked: v.string(),
  }),
  setup: v.nullable(AppSetupSchema),
  /**
   * A tile's state worded, for the client's own optimistic states: the
   * answers a press can leave (the others come worded in each tile)
   */
  states: v.strictObject({
    /** "Up to {code}" (S02E05) */
    upTo: v.string(),
    /** "Up to S{n}": a season stop */
    upToSeason: v.string(),
  }),
  steps: v.array(SetupPartSchema),
  /** Today's top series where the member is */
  top: v.nullable(AppWelcomeTopSchema),
  username: v.strictObject({
    ...AppHeadSchema.entries,
    /** "tvseri.es/u/": before the field, the profile's address */
    address: v.string(),
    /** Handles to offer with "Another one", in order */
    alternatives: v.array(v.string()),
    another: v.string(),
    current: v.string(),
    /** The profile preview before anything is picked */
    nothingPicked: v.string(),
    /** The profile preview's line, parts joined with " · " (`{n}` each) */
    picked: v.strictObject({
      caughtUp: v.string(),
      watching: v.string(),
      watchlist: v.string(),
    }),
    rules: v.string(),
    /** Someone took the handle between the check and the save */
    taken: v.string(),
  }),
  watched: v.strictObject({
    ...AppHeadSchema.entries,
    allOfIt: v.string(),
    /**
     * A season stop picked on Watched lands on Watching and counts there,
     * shown on Watched: "{label} · Watching" ("Up to S2 · Watching")
     */
    countsOnWatching: v.string(),
    /** A series picked on Watching, shown held on Watched: "Watching · {label}" */
    onWatching: v.string(),
    /** "Pick a season": when the seasons don't fit as buttons */
    pickSeason: v.string(),
    /** The season card: "How far did you get?" */
    question: v.string(),
    /** "Season {n}": a season's tab in the card's picker */
    season: v.string(),
    seasonNote: v.string(),
    /** "{title}: seen up to a season": a tile's season button, for assistive tech */
    seasons: v.string(),
    /** Under the stop answers: where a partial watch picked here lands */
    stopNote: v.string(),
    /**
     * "Stopped after {label}": a stop's button ("S4") and its tile ("S4",
     * or the episode code, "S01E05")
     */
    stoppedAfter: v.string(),
    /** "Stopped part way…": a one-season series' choice, opening the episode picker */
    stoppedPartWay: v.string(),
    tabs: v.array(AppWelcomeTabSchema),
  }),
  watching: v.strictObject({
    ...AppHeadSchema.entries,
    answers: v.strictObject({
      seenAll: v.string(),
      started: v.string(),
      upTo: v.string(),
      watchlist: v.string(),
    }),
    /** "You can add dates later in your watch history." */
    datesLater: v.string(),
    /** "Not out yet: {premiere}. It goes on your calendar." */
    notOut: v.string(),
    /** A series that counts on Watched (finished or up to date), shown on Watching: "Watched · {label}" */
    onWatched: v.string(),
    question: v.string(),
    upTo: v.strictObject({
      ...AppHeadSchema.entries,
      /** The season's episodes didn't load */
      failed: v.string(),
      /** "E{n} isn’t out yet; …": under the chips */
      notOut: v.string(),
      /** "E{n} is out {date}; …": `{date}` like "Dec 18" */
      outOn: v.string(),
    }),
  }),
});

export type AppWelcome = v.InferOutput<typeof AppWelcomeSchema>;

/** `PUT /api/app/me/welcome` (`WelcomeUpdateSchema`): where the stamps stand after it */
export const AppWelcomeStampedSchema = v.strictObject({
  dismissed: v.boolean(),
  usernameChosen: v.boolean(),
  welcomeSeen: v.boolean(),
});

export type AppWelcomeStamped = v.InferOutput<typeof AppWelcomeStampedSchema>;
