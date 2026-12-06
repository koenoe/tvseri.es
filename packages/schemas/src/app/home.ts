import * as v from 'valibot';

/**
 * A series as a Home row draws it. One shape for every row: a row reads
 * the fields it draws and the rest are empty ('' or []).
 */
const AppHomeTileSchema = v.strictObject({
  /**
   * `YYYY-MM-DD`: the day a tile counts down to (a premiere's "Tonight",
   * "3 days"), which the app words by `countdownOf`
   * (`contract/rules/relative-date/`); '' for none
   */
  airDate: v.string(),
  /** TMDB URLs, '' for what the series lacks */
  backdrop: v.string(),
  /** `#rrggbb`: the page colour while a spotlight slide shows; '' elsewhere */
  color: v.string(),
  /** The meta line: "2026–", "1 season", "Comedy"; "Fri Dec 4", "Full season" */
  facts: v.array(v.string()),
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
  poster: v.string(),
  title: v.string(),
});

/**
 * What fills a section, in the web's names (`HOME_SLOTS`). A picklist, so
 * a kind a later server adds is one the app skips.
 */
const AppHomeKindSchema = v.picklist([
  'hidden-gems',
  'new-this-week',
  'pick-one',
  'premieres',
  'spotlight',
  'top-picks',
]);

const AppHomeSectionSchema = v.strictObject({
  /** Its read failed: no items, the web's failed row in its place */
  failed: v.boolean(),
  items: v.array(AppHomeTileSchema),
  kind: AppHomeKindSchema,
  /** "Loved by the few who found them"; '' for none */
  subtitle: v.string(),
  /** "Top Picks for November" */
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
