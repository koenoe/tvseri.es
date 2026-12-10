import * as v from 'valibot';

import { AppIconSchema } from './parts';

/**
 * The person page's answers, composed by the web page's own rules
 * (`apps/web/src/lib/person`): every word, count and position the page draws,
 * so the app draws without date maths or copy of its own.
 */

/**
 * How a part of the page came back, each on its own as the web's
 * `GuardedSection`: `ok` (something to draw), `failed` (its read failed; the
 * app draws the failed section over its ghost), `absent` (nothing to draw:
 * none known, or no TV credit for Career, Series and Collaborators)
 */
const AppPersonPartStateSchema = v.picklist(['absent', 'failed', 'ok']);

/** A span of the Career track, in % of its width */
const AppPersonBarSchema = v.strictObject({
  end: v.number(),
  start: v.number(),
});

/** A year on the Career axis, at its % of the track */
const AppPersonTickSchema = v.strictObject({
  at: v.number(),
  label: v.string(),
});

/** A family member a line names; `id` links to their page when TMDB knows them */
const AppPersonFamilyPersonSchema = v.strictObject({
  id: v.nullable(v.number()),
  name: v.string(),
});

/** One row of the Series list (the web's `ShowRowView`) */
const AppPersonShowRowSchema = v.strictObject({
  /** In Behind the camera */
  behind: v.boolean(),
  /** "Director, executive producer"; '' without crew work */
  crew: v.string(),
  /** Only crew credits: the meta row is the crew work, no role or episodes */
  crewOnly: v.boolean(),
  /** "62 episodes"; null for crew-only rows or none known */
  episodes: v.nullable(v.string()),
  /** In Guest roles */
  guest: v.boolean(),
  /** The series */
  id: v.number(),
  name: v.string(),
  /** Characters; "Role not listed" when TMDB has none; the crew work for crew */
  role: v.string(),
  /** In Series */
  series: v.boolean(),
  /** A voice or narration credit: the mic, not the person */
  voice: v.boolean(),
  /** Announced work, pink: "In development", "Premieres Jun 12"; null for the rest */
  when: v.nullable(v.string()),
  /** "2008–2013", "2022", "No date yet"; '' when unknown */
  years: v.string(),
});

/** A filter pill of the Series list, with what its list folds to */
const AppPersonShowFilterSchema = v.strictObject({
  /** Rows the filter holds: the section head's count when it is chosen */
  count: v.number(),
  /**
   * Where the list folds after its first `preview` rows (the web's
   * `lib/fold`): `all` everywhere, `phone` closed and held tall only, `none`
   */
  fold: v.picklist(['all', 'none', 'phone']),
  id: v.picklist(['all', 'crew', 'guest', 'series']),
  /** "All", "Series", "Guest roles", "Behind the camera" */
  label: v.string(),
  /** "Show all 69 series" */
  showAll: v.string(),
});

/**
 * `GET /api/app/person/:id`: the person page as it is for everyone (the
 * viewer's parts are `/person/:id/me`), from the web page's cached reads.
 * Each section carries its own state; the person failing is a 502.
 */
export const AppPersonPageSchema = v.strictObject({
  /** Awards from Wikidata: up to four family cards; `failed` while Wikidata is down */
  awards: v.strictObject({
    /** The lane's cards, most wins first; [] unless `ok` */
    cards: v.array(
      v.strictObject({
        /** The big number: wins, else nominations */
        count: v.number(),
        /** What it was for: the works, or category and work for a lone award; '' for none */
        detail: v.string(),
        /** "Primetime Emmys", "Tony Award nomination" */
        label: v.string(),
      }),
    ),
    /** The head's link to the awards sheet ("All 12"); null with one award */
    more: v.nullable(v.string()),
    state: AppPersonPartStateSchema,
  }),
  /** TMDB's biography, paragraphs split by blank lines; '' without one */
  biography: v.string(),
  career: v.strictObject({
    /** The head's link to Series ("All 27", "1 series"); null without series */
    all: v.nullable(v.string()),
    /** The chart; null unless `ok` */
    chart: v.nullable(
      v.strictObject({
        /** Year ticks: every 20 years on a phone, every 10 open wide */
        axis: v.strictObject({
          phone: v.array(AppPersonTickSchema),
          wide: v.array(AppPersonTickSchema),
        }),
        /** Faint decade lines, % of the track */
        grid: v.array(v.number()),
        /** The one-off roles under the rule; null without */
        guest: v.nullable(
          v.strictObject({
            count: v.number(),
            /** Spoken: "38 guest roles, 1977 to 2020. Show them in Series" */
            label: v.string(),
            /** One tick per role, % of the track */
            ticks: v.array(v.number()),
            /** "1977–2020" */
            years: v.string(),
          }),
        ),
        /** Thicker = more episodes: drawn only beside bars, not over guest ticks alone */
        key: v.boolean(),
        /** Today, or the date of death */
        marker: v.strictObject({
          at: v.number(),
          died: v.boolean(),
          /** "Today", "Died Mar 17, 2023" */
          label: v.string(),
        }),
        rows: v.array(
          v.strictObject({
            /** The whole extent, first year to the end of the last */
            bar: AppPersonBarSchema,
            /** "62 episodes" */
            episodes: v.string(),
            id: v.number(),
            /** Spoken: "Breaking Bad: Walter White, 62 episodes, 2008–2013" */
            label: v.string(),
            /** Shortened beside its parent series ("Life's Still Unfair") */
            name: v.string(),
            role: v.string(),
            /** The stretches it aired: a year without a season breaks the bar */
            runs: v.array(AppPersonBarSchema),
            voice: v.boolean(),
            /** Bar weight by episodes: 1 (1–5) 2 pt, 2 (6–20) 4 pt, 3 (21+) 6 pt */
            weight: v.picklist([1, 2, 3]),
            /** "2008–2013" */
            years: v.string(),
          }),
        ),
        /** Announced work: a pink bar past the marker */
        upcoming: v.array(
          v.strictObject({
            bar: AppPersonBarSchema,
            /** "No date yet" or the year */
            date: v.string(),
            id: v.number(),
            /** Spoken: "Tightrope!: Director, In development, No date yet" */
            label: v.string(),
            name: v.string(),
            role: v.string(),
            /** "In development", "Premieres Jun 12" */
            when: v.string(),
          }),
        ),
      }),
    ),
    state: AppPersonPartStateSchema,
  }),
  collaborators: v.strictObject({
    /** Up to six faces; [] unless `ok` */
    people: v.array(
      v.strictObject({
        id: v.number(),
        /** TMDB's profile URL, '' without one */
        image: v.string(),
        /** Spoken: "Bob Odenkirk, Actor, 2 series, 45 episodes" */
        label: v.string(),
        name: v.string(),
        /** Their character, else the job ("Executive producer") */
        role: v.string(),
      }),
    ),
    state: AppPersonPartStateSchema,
  }),
  /**
   * The header's facts: born (or died) with the age, the place, the
   * occupation, each with its icon; [] for none
   */
  facts: v.array(v.strictObject({ icon: AppIconSchema, text: v.string() })),
  /**
   * The header's family and awards lines (Wikidata), each null when there is
   * nothing to say, all null while Wikidata is down
   */
  family: v.strictObject({
    /** "4 Emmys, 1 Tony, 1 Audie Award": links to Awards */
    awards: v.nullable(v.string()),
    /** "Daughter Taylor Dearden" */
    children: v.nullable(
      v.strictObject({
        /** "Daughter", "Sons", "Children" */
        label: v.string(),
        people: v.array(AppPersonFamilyPersonSchema),
      }),
    ),
    /** "Married to Robin Dearden since 1989" */
    spouse: v.nullable(
      v.strictObject({
        person: AppPersonFamilyPersonSchema,
        /** What follows the name: " since 1989", ", 1977–1982", or '' */
        years: v.string(),
      }),
    ),
  }),
  id: v.number(),
  /** TMDB's profile URL, '' without one */
  image: v.string(),
  knownFor: v.strictObject({
    /** Up to five; [] unless `ok` */
    items: v.array(
      v.strictObject({
        id: v.number(),
        /** A series links to its page; a film is shown, desaturated, never linked */
        kind: v.picklist(['film', 'series']),
        /** Spoken: "Breaking Bad, Walter White, 62 episodes" */
        label: v.string(),
        /** The part: "Walter White", "Created, directed 5 episodes", "Film" */
        line1: v.string(),
        /** The extent: "62 episodes", the year; '' when neither is known */
        line2: v.string(),
        /** TMDB's poster URL, '' without one */
        poster: v.string(),
        title: v.string(),
      }),
    ),
    state: AppPersonPartStateSchema,
  }),
  /** "1962 – 2023" under the name when the person has died; null else */
  lifeYears: v.nullable(v.string()),
  /** The IMDb pill and the social circles (Wikidata is never drawn) */
  links: v.strictObject({
    /** The IMDb page; null without one */
    imdb: v.nullable(v.string()),
    socials: v.array(
      v.strictObject({
        kind: v.picklist(['instagram', 'tiktok', 'x', 'youtube']),
        /** Spoken: "Bryan Cranston on Instagram" */
        label: v.string(),
        url: v.string(),
      }),
    ),
  }),
  name: v.string(),
  /**
   * The longest word's width in em at the display face, when it is wider
   * than the column takes (4.5 em): the name is set at min(display, column
   * width / nameFit). null: the display size
   */
  nameFit: v.nullable(v.number()),
  /** The web page's path, for Share: "/person/17419/bryan-cranston" */
  path: v.string(),
  series: v.strictObject({
    /** The filter pills, an empty one left out; [] for self credits only (no pills, no count) */
    filters: v.array(AppPersonShowFilterSchema),
    /** Rows shown before Show all */
    preview: v.number(),
    /** Newest first; [] unless `ok` */
    rows: v.array(AppPersonShowRowSchema),
    /** The folded talk and award shows (`/person/:id/self-credits`); null without */
    self: v.nullable(
      v.strictObject({
        count: v.number(),
        /** "As himself", "As herself", "As themselves" */
        label: v.string(),
        /** "46 talk shows, award shows and documentaries" */
        summary: v.string(),
      }),
    ),
    state: AppPersonPartStateSchema,
    /** Announced work, its own group (open wide only, as the web's desktop) */
    upcoming: v.array(AppPersonShowRowSchema),
  }),
});

export type AppPersonPage = v.InferOutput<typeof AppPersonPageSchema>;

/** The viewer's mark on one of the person's series */
const AppPersonCreditSchema = v.strictObject({
  /** Watched completely: ✓; else the eye */
  complete: v.boolean(),
  /** Career's caption open wide and held tall: "62 of 62 watched" */
  count: v.string(),
  /**
   * Career's bar for the series cut at the watched share, run by run: lit
   * pieces filled white/92, the rest outlined (% of the track, the chart's
   * own positions); [] when the series has no row in the chart
   */
  fill: v.array(
    v.strictObject({ end: v.number(), lit: v.boolean(), start: v.number() }),
  ),
  /** The watched share, 0–1 */
  fraction: v.number(),
  /** Series row open wide: "Watched", "10 of 20 watched" */
  row: v.string(),
  seriesId: v.number(),
  /** Series row closed: "Watched" or "10 of 20" */
  short: v.string(),
  /** Career's caption closed, beside the ✓ or the eye: "62 of 62" */
  tally: v.string(),
});

/**
 * `GET /api/app/person/:id/me`: the viewer's parts of the person page: the
 * watched line and the mark on each series (Career's fills and captions,
 * Series' marks). A failed read is a 502, never "watched nothing".
 */
export const AppPersonMeSchema = v.strictObject({
  /** Every series the viewer watched some of; [] for none */
  credits: v.array(AppPersonCreditSchema),
  /**
   * "Watched **67 episodes**, 3 of 69 series" (`episodes` bold); null when
   * the viewer watched none of their work (no line, and Career's key leaves
   * out Watched and Not watched)
   */
  watched: v.nullable(
    v.strictObject({
      /** "67 episodes" */
      episodes: v.string(),
      /** "3 of 69 series" */
      series: v.string(),
    }),
  ),
});

export type AppPersonMe = v.InferOutput<typeof AppPersonMeSchema>;

const AppPersonAwardSchema = v.strictObject({
  /** "Primetime Emmy Award for Outstanding Lead Actor in a Drama Series" */
  award: v.string(),
  /** The work; '' when Wikidata names none */
  work: v.string(),
  /** "2014"; '' when unknown */
  year: v.string(),
});

/**
 * `GET /api/app/person/:id/awards`: the awards sheet, read when it opens:
 * wins, then nominations, newest first in each
 */
export const AppPersonAwardsSchema = v.strictObject({
  /** "11 wins, 1 nomination" */
  counts: v.string(),
  nominated: v.array(AppPersonAwardSchema),
  /** "Bryan Cranston’s awards" */
  title: v.string(),
  won: v.array(AppPersonAwardSchema),
});

export type AppPersonAwards = v.InferOutput<typeof AppPersonAwardsSchema>;

/**
 * `GET /api/app/person/:id/self-credits`: "As himself", the talk shows,
 * award shows and documentaries, read when the fold opens
 */
export const AppPersonSelfCreditsSchema = v.strictObject({
  /** "As himself" */
  label: v.string(),
  rows: v.array(AppPersonShowRowSchema),
});

export type AppPersonSelfCredits = v.InferOutput<
  typeof AppPersonSelfCreditsSchema
>;
