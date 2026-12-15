import * as v from 'valibot';

import { SetupPartSchema } from '../user';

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
 * Finish setting up, while any part is open (within 30 days of sign-up):
 * the row on Home and the profile, the account menu's item and the empty
 * states that lead back into the welcome. null once done or gone.
 */
export const AppSetupSchema = v.strictObject({
  /** Step-specific CTA label, e.g. "Add watching", "Pick your services" */
  action: v.string(),
  bars: v.array(AppSetupBarSchema),
  /** Short explanation of what the next step unlocks */
  body: v.string(),
  /** "2 of 5" */
  count: v.string(),
  doneCount: v.number(),
  empty: v.strictObject({
    continueWatching: AppSetupEmptySchema,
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
  /** Under the title: the service it streams on, or the original title a search matched */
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
    later: v.string(),
    skip: v.string(),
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
  }),
  intro: v.strictObject({ ...AppHeadSchema.entries, start: v.string() }),
  services: v.strictObject({
    ...AppHeadSchema.entries,
    none: v.string(),
    /** "{n} picked" */
    picked: v.string(),
  }),
  setup: v.nullable(AppSetupSchema),
  steps: v.array(SetupPartSchema),
  /** Today's top series where the member is */
  top: v.nullable(AppWelcomeTopSchema),
  username: v.strictObject({
    ...AppHeadSchema.entries,
    /** Handles to offer with "Another one", in order */
    alternatives: v.array(v.string()),
    another: v.string(),
    current: v.string(),
    rules: v.string(),
  }),
  watched: v.strictObject({
    ...AppHeadSchema.entries,
    allOfIt: v.string(),
    /** The season card: "How far did you get?" */
    question: v.string(),
    seasonNote: v.string(),
    /** "{n} seen" */
    seen: v.string(),
    tabs: v.array(AppWelcomeTabSchema),
    /** "Up to season {n}" */
    upToSeason: v.string(),
  }),
  watching: v.strictObject({
    ...AppHeadSchema.entries,
    answers: v.strictObject({
      remove: v.string(),
      seenAll: v.string(),
      started: v.string(),
      upTo: v.string(),
      watchlist: v.string(),
    }),
    /** "You can add dates later in your watch history." */
    datesLater: v.string(),
    /** "Not out yet: {premiere}. It goes on your calendar." */
    notOut: v.string(),
    /** "Watching · {n}" */
    picked: v.string(),
    question: v.string(),
    upTo: AppHeadSchema,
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
