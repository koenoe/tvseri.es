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
  /**
   * `#rrggbb`: the page colour while a spotlight slide shows, a feature's or
   * toy's picture shade (its ground, and the colour the series page opens
   * in); '' elsewhere
   */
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
  'feature',
  'hidden-gems',
  'new-this-week',
  'pick-one',
  'premieres',
  'spotlight',
  'toy',
  'top-picks',
]);

/**
 * Today's feature, one card a day: its kind and that kind's part (the rest
 * null), each in the words the web draws it with. "Show" is a tile with
 * the web's show facts (years, seasons, genre) and its picture's shade.
 */
const AppHomeFeatureSchema = v.strictObject({
  archive: v.nullable(
    v.strictObject({
      /** The tagline, then why it is here */
      line: v.string(),
      show: AppHomeTileSchema,
      /** "24 years old, not trending this week" */
      why: v.string(),
    }),
  ),
  /**
   * The Binge calculator's shows, the day's pick first. The finish day
   * depends on today and the viewer's pace, so the plan is the app's
   */
  binge: v.nullable(
    v.strictObject({
      choices: v.array(
        v.strictObject({
          /** "186 episodes · 76h 39m" */
          facts: v.string(),
          /** Minutes an episode */
          runtime: v.number(),
          /** Episodes per season, in order */
          seasons: v.array(v.number()),
          show: AppHomeTileSchema,
        }),
      ),
    }),
  ),
  /**
   * Next big premiere: each a tile with its air day (the app counts down
   * to it by `countdownOf`) and facts ("Nov 17", "Season 4")
   */
  countdown: v.nullable(v.strictObject({ items: v.array(AppHomeTileSchema) })),
  didYouKnow: v.nullable(
    v.strictObject({
      facts: v.array(
        v.strictObject({
          show: AppHomeTileSchema,
          /** The sentence */
          text: v.string(),
          /** Under the number: "hours", "episodes", "years on air" */
          unit: v.string(),
          /** The big number, grouped: "1,234" */
          value: v.string(),
        }),
      ),
    }),
  ),
  kind: v.picklist(['archive', 'binge', 'countdown', 'did-you-know', 'stills']),
  /** The card's label: "From the archive", "Next big premiere" */
  label: v.string(),
  stills: v.nullable(
    v.strictObject({
      /** "10 episodes, June 2023" (either part may be missing) */
      facts: v.string(),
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
    }),
  ),
});

/** One step of a Connected by chain: a series or the person who links two */
const AppConnectedNodeSchema = v.strictObject({
  id: v.number(),
  /** A series' poster or a person's face, '' without one */
  image: v.string(),
  kind: v.picklist(['person', 'show']),
  /** Spoken: "Bryan Cranston, Hal · Walter White" */
  label: v.string(),
  name: v.string(),
  /** A person's roles: "Hal · Walter White", "Saul Goodman, in both"; '' for a series */
  roles: v.string(),
});

/** One side of a Versus pair */
const AppVersusSideSchema = v.strictObject({
  id: v.number(),
  poster: v.string(),
  title: v.string(),
});

/**
 * Today's toy, one a day: its kind and that kind's part (the rest null),
 * in the words the web draws it with (signed out: the "If you liked" day
 * is a member's)
 */
const AppHomeToySchema = v.strictObject({
  connectedBy: v.nullable(
    v.strictObject({
      paths: v.array(
        v.strictObject({
          /** Series, person, series, person, series */
          nodes: v.array(AppConnectedNodeSchema),
          /** "Malcolm in the Middle to Better Call Saul, in 2 steps" */
          title: v.string(),
        }),
      ),
    }),
  ),
  kind: v.picklist(['connected-by', 'versus', 'whats-on', 'where-set']),
  /** The card's label: "Connected by", "Where are they set?" */
  label: v.string(),
  versus: v.nullable(
    v.strictObject({
      /** Under the comparison until one is chosen */
      hint: v.string(),
      /** The card's heading line: "Similar. Which first?" */
      line: v.string(),
      pairs: v.array(
        v.strictObject({
          left: AppVersusSideSchema,
          right: AppVersusSideSchema,
          rows: v.array(
            v.strictObject({
              /** "Score", "Seasons", "Episodes", "On air" */
              label: v.string(),
              left: v.string(),
              right: v.string(),
              /** The side drawn emphasised; null for neither */
              winner: v.nullable(v.picklist(['left', 'right'])),
            }),
          ),
        }),
      ),
    }),
  ),
  whatsOn: v.nullable(
    v.strictObject({
      channels: v.array(
        v.strictObject({
          /** Spoken: "Channel 01, HBO: The Wire" */
          label: v.string(),
          network: v.strictObject({
            /** The square service icon on the remote, '' without one */
            icon: v.string(),
            id: v.number(),
            name: v.string(),
            /** The wide logo on the screen, drawn white; '' without one (its name instead) */
            wordmark: v.string(),
          }),
          /** "01" */
          number: v.string(),
          show: AppHomeTileSchema,
        }),
      ),
    }),
  ),
  whereSet: v.nullable(
    v.strictObject({
      places: v.array(
        v.strictObject({
          /** "Set in Baltimore" */
          chip: v.string(),
          lat: v.number(),
          lng: v.number(),
          name: v.string(),
          /** The day's pick first, then up to two more set there */
          shows: v.array(AppHomeTileSchema),
          slug: v.string(),
        }),
      ),
      /** The place the day starts on, an index into `places` */
      start: v.number(),
    }),
  ),
});

const AppHomeSectionSchema = v.strictObject({
  /** Its read failed: no items, the web's failed row in its place */
  failed: v.boolean(),
  /** For `feature`; null otherwise */
  feature: v.nullable(AppHomeFeatureSchema),
  /** The tiles of a row; [] for `feature` and `toy` */
  items: v.array(AppHomeTileSchema),
  kind: AppHomeKindSchema,
  /** "Loved by the few who found them"; '' for none */
  subtitle: v.string(),
  /** "Top Picks for November", "Today’s feature" */
  title: v.string(),
  /** For `toy`; null otherwise */
  toy: v.nullable(AppHomeToySchema),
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
export type AppHomeFeature = NonNullable<AppHomeSection['feature']>;
export type AppHomeToy = NonNullable<AppHomeSection['toy']>;
