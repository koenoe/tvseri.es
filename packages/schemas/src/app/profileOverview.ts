import * as v from 'valibot';

import { TASTE_LEVELS } from '../circle-people';
import { AppProfileLedgerSchema } from './profileLedger';
import {
  AppContinueItemSchema,
  AppProfileIdentitySchema,
  AppProfileRelationKindSchema,
  AppThisWeekItemSchema,
} from './profileParts';
import { AppSettingsServiceSchema } from './settings';
import { AppSetupSchema } from './welcome';

export const AppProfileFollowResultSchema = v.strictObject({
  followerCount: v.number(),
  following: v.boolean(),
});

export const AppProfileWatchProvidersInputSchema = v.strictObject({
  providerIds: v.array(v.number()),
});

export const AppProfileWatchProvidersResultSchema = v.strictObject({
  /**
   * The list the API kept, in order: it keeps a service that syncs even
   * when the list left it out, so Settings settles on this
   */
  services: v.array(AppSettingsServiceSchema),
  watchesOn: v.array(
    v.strictObject({
      logo: v.string(),
      name: v.string(),
    }),
  ),
  watchesOnExtra: v.number(),
});

const AppProfileRelationBadgeSchema = v.strictObject({
  kind: AppProfileRelationKindSchema,
  label: v.string(),
});

const AppProfileFavouriteSliceSchema = v.strictObject({
  backdrop: v.string(),
  backdropColor: v.string(),
  facts: v.array(v.string()),
  inFavourites: v.boolean(),
  logo: v.string(),
  logoRatio: v.nullable(v.number()),
  relation: v.nullable(AppProfileRelationBadgeSchema),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

const AppProfileRecentEpisodeSchema = v.strictObject({
  code: v.string(),
  episode: v.number(),
  runtime: v.number(),
  season: v.number(),
  watchedAt: v.nullable(v.number()),
});

const AppProfileRecentStackSchema = v.strictObject({
  backdropColor: v.string(),
  codeRange: v.string(),
  episodes: v.array(AppProfileRecentEpisodeSchema),
  isNewToYou: v.boolean(),
  latestWatchedAt: v.nullable(v.number()),
  poster: v.string(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

const AppProfileYearSoFarSchema = v.strictObject({
  currentWeekIndex: v.nullable(v.number()),
  hasEpisodes: v.boolean(),
  sentence: v.nullable(v.string()),
  weeks: v.array(v.number()),
  year: v.number(),
});

const AppProfileGetStartedStepSchema = v.strictObject({
  body: v.string(),
  done: v.boolean(),
  kind: v.picklist(['alreadySeen', 'history', 'services']),
  title: v.string(),
});

const AppProfileGetStartedServiceSchema = v.strictObject({
  id: v.number(),
  logo: v.string(),
  name: v.string(),
  selected: v.boolean(),
});

const AppProfileGetStartedShowSchema = v.strictObject({
  backdropColor: v.string(),
  poster: v.string(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

const AppProfileBorrowedPickSchema = v.strictObject({
  backdrop: v.string(),
  backdropColor: v.string(),
  code: v.string(),
  episodeCount: v.number(),
  episodeTitle: v.string(),
  facts: v.array(v.string()),
  logo: v.string(),
  logoRatio: v.nullable(v.number()),
  poster: v.string(),
  seriesId: v.number(),
  slug: v.string(),
  sourceLabel: v.string(),
  title: v.string(),
});

const AppProfileAlmostDoneItemSchema = v.strictObject({
  backdropColor: v.string(),
  code: v.string(),
  episode: v.number(),
  firstEpisodeNumber: v.number(),
  poster: v.string(),
  season: v.number(),
  seasonDone: v.number(),
  seasonTotal: v.number(),
  seriesId: v.number(),
  slug: v.string(),
  timeLeftShort: v.nullable(v.string()),
  timeLeftText: v.nullable(v.string()),
  title: v.string(),
  toGo: v.number(),
});

const AppProfileLedgerSummaryShowSchema = v.strictObject({
  openCount: v.number(),
  poster: v.string(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

const AppProfilePausedItemSchema = v.strictObject({
  backdropColor: v.string(),
  code: v.string(),
  lastWatchedAt: v.nullable(v.number()),
  poster: v.string(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

const AppProfileOutNowItemSchema = v.strictObject({
  airDate: v.string(),
  backdropColor: v.string(),
  cancelled: v.boolean(),
  code: v.string(),
  episode: v.number(),
  footnote: v.nullable(v.string()),
  kind: v.picklist(['episode', 'season-complete']),
  poster: v.string(),
  runtimeText: v.nullable(v.string()),
  season: v.number(),
  seriesId: v.number(),
  slug: v.string(),
  subtitle: v.string(),
  title: v.string(),
});

const AppProfileCatchingUpChipSchema = v.strictObject({
  code: v.string(),
  episode: v.number(),
  label: v.string(),
  runtime: v.nullable(v.number()),
});

const AppProfileCatchingUpRunwaySchema = v.strictObject({
  date: v.string(),
  daysToGo: v.nullable(v.number()),
  kind: v.picklist(['out-now', 'upcoming']),
  label: v.string(),
});

const AppProfileCatchingUpItemSchema = v.strictObject({
  backdropColor: v.string(),
  chips: v.array(AppProfileCatchingUpChipSchema),
  nextCode: v.string(),
  nextSeasonChip: v.nullable(v.string()),
  nextTitle: v.string(),
  overflowCount: v.number(),
  poster: v.string(),
  runtimeText: v.nullable(v.string()),
  runway: v.nullable(AppProfileCatchingUpRunwaySchema),
  season: v.number(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
  waitingCount: v.number(),
});

const AppProfileComingUpLaterItemSchema = v.strictObject({
  backdropColor: v.string(),
  date: v.string(),
  daysToGo: v.number(),
  kind: v.picklist(['binge', 'returning']),
  label: v.string(),
  poster: v.string(),
  progressFraction: v.number(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

const AppProfileCirclePickPersonSchema = v.strictObject({
  level: v.nullable(v.picklist(TASTE_LEVELS)),
  sharedCount: v.number(),
  username: v.string(),
});

const AppProfileCirclePickSchema = v.strictObject({
  backdrop: v.string(),
  backdropColor: v.string(),
  logo: v.string(),
  logoRatio: v.nullable(v.number()),
  people: v.array(AppProfileCirclePickPersonSchema),
  reason: v.string(),
  seasonsEpisodes: v.string(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
  year: v.string(),
});

const AppProfilePickOneCardSchema = v.strictObject({
  backdropColor: v.string(),
  metaLine: v.string(),
  networkLogo: v.nullable(v.string()),
  networkName: v.nullable(v.string()),
  onWatchlist: v.boolean(),
  poster: v.string(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

/**
 * Your own profile's lanes. A lane whose read failed is null, and the app
 * draws its failed block (the web's `Hole`): Up next, Almost done, Out now,
 * Catching up, Coming up and Paused all read the overview, Season ledger the
 * ledger, From your circle the circle. An empty lane is its own empty value,
 * never null. `getStarted` is null by design once it's done.
 */
const AppProfileOwnerOverviewSchema = v.strictObject({
  almostDone: v.nullable(
    v.strictObject({
      closestText: v.nullable(v.string()),
      items: v.array(AppProfileAlmostDoneItemSchema),
    }),
  ),
  catchingUp: v.nullable(
    v.strictObject({
      items: v.array(AppProfileCatchingUpItemSchema),
    }),
  ),
  circle: v.nullable(
    v.strictObject({
      followingCount: v.number(),
      picks: v.array(AppProfileCirclePickSchema),
    }),
  ),
  comingUp: v.nullable(
    v.strictObject({
      later: v.array(AppProfileComingUpLaterItemSchema),
      nothingAhead: v.boolean(),
      tickets: v.array(AppThisWeekItemSchema),
    }),
  ),
  getStarted: v.nullable(
    v.strictObject({
      doneCount: v.number(),
      regionServices: v.array(AppProfileGetStartedServiceSchema),
      seenSuggestions: v.array(AppProfileGetStartedShowSchema),
      steps: v.array(AppProfileGetStartedStepSchema),
    }),
  ),
  outNow: v.nullable(
    v.strictObject({
      items: v.array(AppProfileOutNowItemSchema),
      nextComingUpText: v.nullable(v.string()),
    }),
  ),
  paused: v.nullable(
    v.strictObject({
      items: v.array(AppProfilePausedItemSchema),
    }),
  ),
  pickOne: v.strictObject({
    badge: v.nullable(v.string()),
    cards: v.array(AppProfilePickOneCardSchema),
    source: v.picklist(['circle', 'empty', 'trending', 'watchlist']),
    watchlistCount: v.number(),
  }),
  seasonLedger: v.nullable(
    v.strictObject({
      active: v.nullable(AppProfileLedgerSchema),
      shows: v.array(AppProfileLedgerSummaryShowSchema),
    }),
  ),
  setup: v.nullable(AppSetupSchema),
  upNext: v.nullable(
    v.strictObject({
      borrowedPicks: v.array(AppProfileBorrowedPickSchema),
      items: v.array(AppContinueItemSchema),
    }),
  ),
});

const AppProfileMatchProofPartSchema = v.strictObject({
  kind: v.picklist(['series', 'text']),
  seriesId: v.nullable(v.number()),
  text: v.string(),
});

const AppProfileVisitorOverviewSchema = v.strictObject({
  alsoWatching: v.strictObject({
    items: v.array(
      v.strictObject({
        backdropColor: v.string(),
        canAddWatchlist: v.boolean(),
        isNewToYou: v.boolean(),
        lastWatchedAt: v.nullable(v.number()),
        lastWatchedCode: v.nullable(v.string()),
        onWatchlist: v.boolean(),
        poster: v.string(),
        seriesId: v.number(),
        slug: v.string(),
        title: v.string(),
      }),
    ),
  }),
  bothWatch: v.strictObject({
    items: v.array(
      v.strictObject({
        backdropColor: v.string(),
        factsLine: v.string(),
        nextLabel: v.nullable(v.string()),
        nextTone: v.picklist(['cyan', 'default', 'pink']),
        poster: v.string(),
        relationLine: v.string(),
        seriesId: v.number(),
        slug: v.string(),
        title: v.string(),
      }),
    ),
    sharedCount: v.number(),
  }),
  match: v.nullable(
    v.strictObject({
      lead: v.string(),
      level: v.nullable(v.picklist(TASTE_LEVELS)),
      levelWord: v.nullable(v.string()),
      newToYou: v.array(
        v.strictObject({
          backdropColor: v.string(),
          onWatchlist: v.boolean(),
          poster: v.string(),
          seriesId: v.number(),
          slug: v.string(),
          title: v.string(),
        }),
      ),
      notEnough: v.boolean(),
      proofParts: v.array(AppProfileMatchProofPartSchema),
      sharedCount: v.number(),
    }),
  ),
  tasteSplit: v.strictObject({
    items: v.array(
      v.strictObject({
        genreName: v.string(),
        genreSlug: v.string(),
        ownerLabel: v.string(),
        theirCount: v.number(),
        theirFraction: v.number(),
        yourCount: v.number(),
        yourFraction: v.number(),
      }),
    ),
  }),
  watchingNow: v.nullable(
    v.strictObject({
      backdrop: v.string(),
      backdropColor: v.string(),
      code: v.string(),
      episodeTitle: v.string(),
      facts: v.array(v.string()),
      isNewToYou: v.boolean(),
      logo: v.string(),
      logoRatio: v.nullable(v.number()),
      onWatchlist: v.boolean(),
      poster: v.string(),
      seriesId: v.number(),
      slug: v.string(),
      title: v.string(),
    }),
  ),
  watchlist: v.strictObject({
    count: v.number(),
    posters: v.array(
      v.strictObject({
        backdropColor: v.string(),
        poster: v.string(),
        seriesId: v.number(),
        slug: v.string(),
        title: v.string(),
      }),
    ),
  }),
});

/** `GET /api/app/u/[username]/overview` */
export const AppProfileOverviewSchema = v.strictObject({
  /** null: the favourites didn't load (its failed block); none is `items: []` */
  favourites: v.nullable(
    v.strictObject({
      items: v.array(AppProfileFavouriteSliceSchema),
      suggestions: v.array(AppProfileFavouriteSliceSchema),
      totalCount: v.number(),
    }),
  ),
  identity: AppProfileIdentitySchema,
  owner: v.nullable(AppProfileOwnerOverviewSchema),
  /** null: the watch history didn't load (its failed block); none is [] */
  recentlyWatched: v.nullable(v.array(AppProfileRecentStackSchema)),
  visitor: v.nullable(AppProfileVisitorOverviewSchema),
  yearSoFar: v.nullable(AppProfileYearSoFarSchema),
});

export type AppProfileOverview = v.InferOutput<typeof AppProfileOverviewSchema>;
export type AppProfileFollowResult = v.InferOutput<
  typeof AppProfileFollowResultSchema
>;
export type AppProfileWatchProvidersResult = v.InferOutput<
  typeof AppProfileWatchProvidersResultSchema
>;
