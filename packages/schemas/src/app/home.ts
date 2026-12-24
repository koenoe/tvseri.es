import * as v from 'valibot';

import { BINGE_WALL_KEYS } from '../home';

import { AppWordmarkSchema } from './discover';
import { AppFactSchema } from './parts';

/**
 * A series as a Home row draws it. One shape for every row: a row reads
 * the fields it draws and the rest are empty ('' or []).
 */
export const AppHomeTileSchema = v.strictObject({
  /**
   * `YYYY-MM-DD`: the day a tile counts down to (a premiere's "Today",
   * "3 days"), which the app words by `countdownOf`
   * (`contract/rules/relative-date/`); '' for none
   */
  airDate: v.string(),
  /** TMDB URLs, '' for what the series lacks */
  backdrop: v.string(),
  /**
   * `#rrggbb`: the page colour while a spotlight slide shows, the shade of a
   * picture card (New this week's and What to binge's, and the colour the series page
   * opens in); '' elsewhere
   */
  color: v.string(),
  /** The meta line: "2026–", "1 season", "Comedy"; a premiere's "Fri Dec 4" */
  facts: v.array(v.string()),
  /** Whether the series has aired yet; false hides the Seen-before prompt ghost on navigation */
  hasAired: v.boolean(),
  id: v.number(),
  /**
   * "#1 trending this week"; a premiere's "Season 9", "New series", on the lead
   * "Season 9 premiere", "Series premiere"; '' for none
   */
  label: v.string(),
  /**
   * Premieres' big ticket, drawn on its backdrop, with its service: at most
   * one, first in the row. None is a row of small ones
   */
  lead: v.boolean(),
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
  /**
   * Where a premiere is on: read out on every ticket, drawn on the lead, whose
   * `wordmark` is null when there is none to draw (its name then). Null in the
   * other rows
   */
  network: v.nullable(
    v.strictObject({
      name: v.string(),
      wordmark: v.nullable(AppWordmarkSchema),
    }),
  ),
  poster: v.string(),
  title: v.string(),
});

/**
 * What fills a section, in the web's names (`HomeSectionKind`). A picklist,
 * so a kind a later server adds is one the app skips.
 */
const AppHomeKindSchema = v.picklist([
  'binge-wall',
  'new-this-week',
  'pick-one',
  'premieres',
  'spotlight',
  'top-picks',
]);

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
  /** Its read failed: no items, the web's failed row in its place */
  failed: v.boolean(),
  /** The tiles of a row; [] for a section with a part of its own */
  items: v.array(AppHomeTileSchema),
  kind: AppHomeKindSchema,
  /** "New series and new seasons, next 60 days"; '' for none */
  subtitle: v.string(),
  /** "Top Picks for November", "What to binge" */
  title: v.string(),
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
