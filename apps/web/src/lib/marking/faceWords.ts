import { episodeCode } from '@tvseri.es/schemas';

import { formatAirWeekdayDate } from '@/lib/format/airDate';

import type { ControlState } from './controlState';

/*
 * Plain (no 'use client'): the marking control draws these words, and the
 * app's answers carry them (`/api/app/me/series-states`).
 */

/** The one button once the series is on the watchlist, and the toggle's on face */
export const ON_WATCHLIST = 'On watchlist';

/** The pair's two buttons, before the series is in any list */
export const WATCHLIST = 'Watchlist';
export const SEEN_IT = 'Seen it';

/*
 * A marking button's accessible name starts with the words it shows, so a
 * voice user can say them (WCAG 2.5.3, label in name), then says what a press
 * does to which series: a grid of them otherwise reads "Seen it" alone.
 */

/** "Seen it: mark The Bear as seen" */
export const seenItName = (title: string) =>
  `${SEEN_IT}: mark ${title} as seen`;

/** "Watchlist: add The Bear to your watchlist", "On watchlist: remove …" */
export const watchlistName = (shown: string, on: boolean, title: string) =>
  on
    ? `${shown}: remove ${title} from your watchlist`
    : `${shown}: add ${title} to your watchlist`;

/** A state the one button draws as a link to the series page */
export type LinkState = Extract<
  ControlState,
  { kind: 'finished' | 'up-to-date' | 'watching' }
>;

/** A face's words: its label, and the fact at its end (null: the label alone) */
export type FaceWords = Readonly<{ fact: string | null; label: string }>;

/**
 * Continue names the next episode, with the season's progress at its end;
 * Up to date ends with the next air date, Finished with the tile's own
 * seasons ("3 seasons"; none: the plain form).
 */
export function linkWords(state: LinkState, seasons: string | null): FaceWords {
  switch (state.kind) {
    case 'watching': {
      const { next, seasonTotal, seasonWatched } = state;
      return {
        fact:
          seasonWatched !== null && seasonTotal
            ? `${seasonWatched} of ${seasonTotal}`
            : null,
        label: next ? `Continue ${episodeCode(next)}` : 'Continue',
      };
    }
    case 'up-to-date':
      return {
        fact: state.nextAirDate
          ? formatAirWeekdayDate(state.nextAirDate)
          : null,
        label: 'Up to date',
      };
    case 'finished':
      return { fact: seasons || null, label: 'Finished' };
  }
}
