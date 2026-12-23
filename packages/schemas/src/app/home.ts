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
   * `#rrggbb`: the page colour while a spotlight slide shows, a feature's or
   * toy's picture shade (its ground, and the colour the series page opens
   * in); '' elsewhere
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
 * What fills a section, in the web's names (`HOME_SLOTS`). A picklist, so
 * a kind a later server adds is one the app skips.
 */
const AppHomeKindSchema = v.picklist([
  'binge-wall',
  'feature',
  'hidden-gems',
  'new-this-week',
  'pick-one',
  'premieres',
  'spotlight',
  'toy',
  'top-picks',
]);

const AppBingeNightsSchema = v.picklist(['every', 'weekends', 'weeknights']);

/** One pace's plan for a Binge calculator show, as the web's card draws it */
const AppBingePlanSchema = v.strictObject({
  /** "Mon Nov 23" (", 2027" when it isn't this year) */
  finish: v.string(),
  /** "1 year 3 months from tonight" for a plan of a year or more; null under a year */
  fromTonight: v.nullable(v.string()),
  ladder: v.strictObject({
    /** On a grouped ladder (past ten seasons): the night half is watched */
    halfway: v.nullable(
      v.strictObject({
        /** 0 (tonight) to 1 (the last night) */
        at: v.number(),
        /** "Halfway · Mar 4" */
        label: v.string(),
        /** Spoken: "Halfway on March 4, 2027" */
        text: v.string(),
      }),
    ),
    /** "When each one is done", "seasons in fives" */
    note: v.string(),
    /** A row per season, or S1 then fives past ten */
    rows: v.array(
      v.strictObject({
        /** "Jan 16"; a group's month "Jul ’27" */
        date: v.string(),
        /** Where its bar starts and ends, 0 (tonight) to 1 (the last night) */
        from: v.number(),
        /** "S3", "S6–10" */
        label: v.string(),
        last: v.boolean(),
        /** Spoken: "Season 3 done January 16, 2027" */
        text: v.string(),
        to: v.number(),
      }),
    ),
    /** The axis' month lines; `narrow`: also on the narrow axis */
    ticks: v.array(
      v.strictObject({
        at: v.number(),
        label: v.string(),
        narrow: v.boolean(),
      }),
    ),
    /** "5 seasons, 62 episodes" */
    title: v.string(),
  }),
  /** Under its Each night option: "Nov 23", past three months "Mar ’27" */
  landing: v.string(),
  /** The hero's line, drawn with dots: "1h 39m a night", "weekends", "47 nights" */
  line: v.array(v.string()),
  nights: AppBingeNightsSchema,
  perNight: v.number(),
});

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
   * The Binge calculator's shows, the day's pick first, each with its plan
   * for every pace (`planBinge` from the answer's `day`: stale after
   * midnight like the rest of Home), and the calculator's words
   */
  binge: v.nullable(
    v.strictObject({
      choices: v.array(
        v.strictObject({
          /** "186 episodes · 76h 39m" */
          facts: v.string(),
          /** "Open Dark" */
          open: v.string(),
          /** One per pace: each `perNight` (1–4) × each `nights` */
          plans: v.array(AppBingePlanSchema),
          show: AppHomeTileSchema,
        }),
      ),
      words: v.strictObject({
        /** "Another series" */
        another: v.string(),
        /** The switches' first choice */
        defaults: v.strictObject({
          nights: AppBingeNightsSchema,
          perNight: v.number(),
        }),
        /** "All done", over the finish day */
        done: v.string(),
        /** "Each night" and its note "· where it lands" */
        eachNight: v.string(),
        eachNightNote: v.string(),
        /** "Nights" and its options: "Every night", "Weeknights", "Weekends" */
        nights: v.string(),
        nightsOptions: v.array(
          v.strictObject({ label: v.string(), nights: AppBingeNightsSchema }),
        ),
        /** The Each night options: "1 ep" … "4 eps" */
        perNightOptions: v.array(
          v.strictObject({ label: v.string(), perNight: v.number() }),
        ),
        /** "Tonight", the axis' start */
        tonight: v.string(),
      }),
    }),
  ),
  /**
   * Next big premiere: each a tile with its air day (the app counts down
   * to it by `countdownOf`) and facts ("Nov 17", "Season 4")
   */
  countdown: v.nullable(
    v.strictObject({
      items: v.array(AppHomeTileSchema),
      /** Each of `items`, in its order: its button, "Open The Traitors" */
      links: v.array(v.strictObject({ open: v.string() })),
    }),
  ),
  didYouKnow: v.nullable(
    v.strictObject({
      facts: v.array(
        v.strictObject({
          /** "Open Better Call Saul" */
          open: v.string(),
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
  /** "Open Dark", once it is chosen */
  open: v.string(),
  poster: v.string(),
  title: v.string(),
});

export const AppConnectedBySchema = v.strictObject({
  /** "Another path" */
  another: v.string(),
  paths: v.array(
    v.strictObject({
      /** Series, person, series, person, series */
      nodes: v.array(AppConnectedNodeSchema),
      /** "Malcolm in the Middle to Better Call Saul, in 2 steps" */
      title: v.string(),
    }),
  ),
});

/**
 * Today's toy, one a day: its kind and that kind's part (the rest null),
 * in the words the web draws it with (signed out: the "If you liked" day
 * is a member's)
 */
const AppHomeToySchema = v.strictObject({
  connectedBy: v.nullable(AppConnectedBySchema),
  kind: v.picklist(['connected-by', 'versus', 'whats-on', 'where-set']),
  /** The card's label: "Connected by", "Where are they set?" */
  label: v.string(),
  versus: v.nullable(
    v.strictObject({
      /** "Another pair" */
      another: v.string(),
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
    }),
  ),
  whereSet: v.nullable(
    v.strictObject({
      /** The map's name: "Map of where series are set" */
      map: v.string(),
      places: v.array(
        v.strictObject({
          /** "Set in Baltimore" */
          chip: v.string(),
          lat: v.number(),
          /** Each of `shows`, in its order: its link name and button */
          links: v.array(
            v.strictObject({
              /** "The Wire, set in Baltimore" */
              label: v.string(),
            }),
          ),
          lng: v.number(),
          name: v.string(),
          /** The tile's arrows: "Next series set in Baltimore" */
          next: v.string(),
          /** "Previous series set in Baltimore" */
          previous: v.string(),
          /** The day's pick first, then up to two more set there */
          shows: v.array(AppHomeTileSchema),
        }),
      ),
      /** The place the day starts on, an index into `places` */
      start: v.number(),
    }),
  ),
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
      /** Its facts: how long, which part of it, its genre */
      show: AppHomeTileSchema,
    }),
  ),
});

export const AppHomeSectionSchema = v.strictObject({
  /** For `binge-wall`; null otherwise */
  bingeWalls: v.nullable(v.array(AppBingeWallSchema)),
  /** Its read failed: no items, the web's failed row in its place */
  failed: v.boolean(),
  /** For `feature`; null otherwise */
  feature: v.nullable(AppHomeFeatureSchema),
  /** The tiles of a row; [] for `binge-wall`, `feature` and `toy` */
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
export type AppBingeWall = v.InferOutput<typeof AppBingeWallSchema>;
export type AppHomeFeature = NonNullable<AppHomeSection['feature']>;
export type AppHomeToy = NonNullable<AppHomeSection['toy']>;
