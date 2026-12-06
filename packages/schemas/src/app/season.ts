import * as v from 'valibot';

import { AppEpisodeMarkSchema, AppEpisodeTileSchema } from './parts';

/** A part of the watched group: an episode row, or a folded run of 3+ */
const AppWatchedItemSchema = v.strictObject({
  /** For `episode` */
  episode: v.nullable(AppEpisodeTileSchema),
  kind: v.picklist(['episode', 'stack']),
  /** For `stack`: its episodes, shown when it opens */
  stack: v.nullable(
    v.strictObject({
      episodes: v.array(AppEpisodeTileSchema),
      /** "4 episodes · Jul 2025" */
      line: v.string(),
      /** "E01–E04 · watched" */
      title: v.string(),
    }),
  ),
});

/**
 * `GET /api/app/series/:id/seasons/:season`: the season header and the
 * Focus wall by the web's rules (`seasonFacts`, `planWall`), for everyone
 * (no marks, as the page's shell) or at `…/me` with the viewer's marks:
 * what they haven't seen first, then the watched group.
 */
export const AppSeasonSchema = v.strictObject({
  facts: v.strictObject({
    /** "All 10 out Dec 18", or the viewer's wait; null without a binge day */
    binge: v.nullable(v.string()),
    /** "10 episodes", "4 of 10 watched"; '' for a placeholder season */
    count: v.string(),
    /** "Jun 26, 2024", "Announced", "No date yet" */
    date: v.string(),
    last: v.nullable(
      v.strictObject({
        /** clock: a time; eye: complete; pink: the next day or year */
        kind: v.picklist(['clock', 'eye', 'pink']),
        text: v.string(),
      }),
    ),
    /** "1 skipped" */
    skipped: v.nullable(v.string()),
  }),
  /** Next up, with what is left in the season ("6 left in Season 3 · 3h 46m") */
  focus: v.nullable(
    v.strictObject({
      /** The overview, two lines on the tile */
      description: v.string(),
      episode: AppEpisodeTileSchema,
      left: v.string(),
    }),
  ),
  /** "Show all 24 episodes" and how many open tiles show before it; null when the season shows whole */
  fold: v.nullable(
    v.strictObject({
      label: v.string(),
      /** Open tiles before the fold, narrow */
      narrow: v.number(),
      /** Open tiles before the fold, wide (null: wide shows them all) */
      wide: v.nullable(v.number()),
    }),
  ),
  /**
   * The season line: every episode in order, its mark and its width weight
   * (its runtime, an unknown one the season's mean, 1 each when none is known)
   */
  line: v.array(
    v.strictObject({
      episodeNumber: v.number(),
      mark: AppEpisodeMarkSchema,
      weight: v.number(),
    }),
  ),
  /** "Season 3", "Specials" */
  name: v.string(),
  number: v.number(),
  /** The open and upcoming episodes after Focus, in order */
  open: v.array(AppEpisodeTileSchema),
  /** "6 watched · 1 skipped" and its rows; null with nothing watched */
  watched: v.nullable(
    v.strictObject({
      heading: v.string(),
      items: v.array(AppWatchedItemSchema),
    }),
  ),
});

export type AppSeason = v.InferOutput<typeof AppSeasonSchema>;
