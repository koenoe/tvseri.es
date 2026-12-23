import * as v from 'valibot';

import { BINGE_WALL_KEYS } from '../home';

import { AppLandingTargetSchema } from './discover';
import { AppFactSchema } from './parts';

/**
 * A series as a Home row draws it. One shape for every row: a row reads
 * the fields it draws and the rest are empty ('' or []).
 */
export const AppHomeTileSchema = v.strictObject({
  /**
   * `YYYY-MM-DD`: the day a tile counts down to (a premiere's "Tonight",
   * "3 days"), which the app words by `countdownOf`
   * (`contract/rules/relative-date/`); '' for none
   */
  airDate: v.string(),
  /** TMDB URLs, '' for what the series lacks */
  backdrop: v.string(),
  /**
   * `#rrggbb`: the page colour while a spotlight slide shows, the shade of a
   * picture card (the stills, the Countdown, What’s on: its ground, and the colour
   * the series page opens in); '' elsewhere
   */
  color: v.string(),
  /** The meta line: "2026–", "1 season", "Comedy"; "Fri Dec 4", "Full season" */
  facts: v.array(v.string()),
  /** Whether the series has aired yet; false hides the Seen-before prompt ghost on navigation */
  hasAired: v.boolean(),
  id: v.number(),
  /** "#1 trending this week", "Season 9 premiere", "Series premiere · Dec 1"; '' for none */
  label: v.string(),
  /** One line: the spotlight's hook, a pick's why; '' for none */
  line: v.string(),
  logo: v.string(),
  /**
   * The logo's width / height, so its box is held before it loads; null
   * without a logo or when its shape isn't known
   */
  logoRatio: v.nullable(v.number()),
  /** `facts` with each one's kind, for its icon */
  meta: v.array(AppFactSchema),
  poster: v.string(),
  title: v.string(),
});

/**
 * What fills a section, in the web's names (`HomeSectionKind`). A picklist,
 * so a kind a later server adds is one the app skips.
 */
const AppHomeKindSchema = v.picklist([
  'binge-wall',
  'countdown',
  'new-this-week',
  'pick-one',
  'premieres',
  'spotlight',
  'stills',
  'top-picks',
  'whats-on',
]);

/**
 * Next big premiere, which takes One season in stills' place when it is near:
 * each a tile with its air day (the app counts down to it by `countdownOf`)
 * and facts ("Nov 17", "Season 4")
 */
const AppCountdownSchema = v.strictObject({
  items: v.array(AppHomeTileSchema),
  /** Each of `items`, in its order: its button, "Open The Traitors" */
  links: v.array(v.strictObject({ open: v.string() })),
});

/**
 * One season in stills, in the words the web draws it with. `show` is a tile
 * with the web's show facts (years, seasons, genre).
 */
const AppStillsSchema = v.strictObject({
  /** "10 episodes, June 2023" (either part may be missing) */
  facts: v.string(),
  /** "Open The Bear" */
  open: v.string(),
  season: v.strictObject({
    number: v.number(),
    /** TMDB URL, '' without one */
    poster: v.string(),
  }),
  show: AppHomeTileSchema,
  stills: v.array(
    v.strictObject({
      /** "E01" */
      code: v.string(),
      episodeNumber: v.number(),
      image: v.string(),
      /** Spoken: "The Bear S02E01 Beef" */
      label: v.string(),
    }),
  ),
  /** "The Bear, season 2 in stills" */
  title: v.string(),
});

/** What’s on, in the words the web draws it with */
const AppWhatsOnSchema = v.strictObject({
  channels: v.array(
    v.strictObject({
      /**
       * "All on HBO" beside Open (`ChannelCaption`), opening the
       * network's landing; null for a network without one
       */
      all: v.nullable(
        v.strictObject({
          target: AppLandingTargetSchema,
          text: v.string(),
        }),
      ),
      /** Spoken: "Channel 01, HBO: The Wire" */
      label: v.string(),
      network: v.strictObject({
        /** The square service icon on the remote, '' without one */
        icon: v.string(),
        name: v.string(),
        /** The wide logo on the screen, drawn white; '' without one (its name instead) */
        wordmark: v.string(),
      }),
      /** "01" */
      number: v.string(),
      /** "Open The Wire" */
      open: v.string(),
      /** On the screen's top edge: "CH 01" */
      screen: v.string(),
      show: AppHomeTileSchema,
    }),
  ),
  /** "Channel down" */
  down: v.string(),
  /** The channel list's name: "Channels" */
  list: v.string(),
  /** "Channel up" */
  up: v.string(),
});

/**
 * What to binge: up to four walls, shortest first, each with its three or
 * four pictures. A wall's name ("This weekend", "This winter"), the sizes of
 * its pictures and the nights a pick takes are the app's, by the rules in
 * `contract/rules/binge-wall/`: they follow the viewer's day and place.
 */
const AppBingeWallSchema = v.strictObject({
  key: v.picklist(BINGE_WALL_KEYS),
  picks: v.array(
    v.strictObject({
      episodes: v.number(),
      /** Spoken: "The Wire, 5 seasons, 60 hours, on your watchlist" */
      label: v.string(),
      /** What a picture's size and the nights go by */
      minutes: v.number(),
      /** "Open The Wire" */
      open: v.string(),
      /** Theirs: a season they're in, or on their watchlist; null for neither */
      own: v.nullable(v.picklist(['watching', 'watchlist'])),
      /**
       * Its facts: how long, which part of it, its genre. `poster` is without
       * words, for a picture narrower than 12:11 (a backdrop loses more there);
       * '' when there is none
       */
      show: AppHomeTileSchema,
    }),
  ),
});

export const AppHomeSectionSchema = v.strictObject({
  /** For `binge-wall`; null otherwise */
  bingeWalls: v.nullable(v.array(AppBingeWallSchema)),
  /** For `countdown`; null otherwise */
  countdown: v.nullable(AppCountdownSchema),
  /** Its read failed: no items, the web's failed row in its place */
  failed: v.boolean(),
  /** The tiles of a row; [] for a section with a part of its own */
  items: v.array(AppHomeTileSchema),
  kind: AppHomeKindSchema,
  /** For `stills`; null otherwise */
  stills: v.nullable(AppStillsSchema),
  /** "New series and new seasons, next 60 days"; '' for none */
  subtitle: v.string(),
  /** "Top Picks for November", "One season in stills" */
  title: v.string(),
  /** For `whats-on`; null otherwise */
  whatsOn: v.nullable(AppWhatsOnSchema),
});

/**
 * `GET /api/app/home`: Home's sections in the web page's order, each
 * planned as the page plans it (no series twice), with its words. A
 * section with nothing to draw is left out, as on the page.
 */
export const AppHomeSchema = v.strictObject({
  /** `YYYY-MM-DD` (UTC): the day Home is for; its "of the day" turns over at midnight */
  day: v.string(),
  sections: v.array(AppHomeSectionSchema),
});

export type AppHome = v.InferOutput<typeof AppHomeSchema>;
export type AppHomeSection = AppHome['sections'][number];
export type AppHomeTile = AppHomeSection['items'][number];
export type AppBingeWall = v.InferOutput<typeof AppBingeWallSchema>;
export type AppCountdown = v.InferOutput<typeof AppCountdownSchema>;
export type AppStills = v.InferOutput<typeof AppStillsSchema>;
export type AppWhatsOn = v.InferOutput<typeof AppWhatsOnSchema>;
