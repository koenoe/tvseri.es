import { type AppWelcomeState, episodeCode } from '@tvseri.es/schemas';

import type { ControlState } from '@/lib/marking/controlState';

import { fill, WELCOME_COPY } from './copy';

/**
 * A welcome tile's state, worded from the viewer's state of the series
 * (`/me/series-states`, or the marking store's live state after a press):
 * where they are up to, a season stop, or its place. null: not picked.
 */
export function welcomeStateOf(state: ControlState): AppWelcomeState {
  switch (state.kind) {
    case 'new':
      return null;
    case 'watchlist':
      return {
        kind: 'watchlist',
        label: WELCOME_COPY.watching.answers.watchlist,
      };
    case 'up-to-date':
      return { kind: 'up-to-date', label: WELCOME_COPY.states.upToDate };
    case 'finished':
      return { kind: 'finished', label: WELCOME_COPY.watching.answers.seenAll };
    case 'watching': {
      const { next } = state;
      if (!next) {
        return { kind: 'watching', label: WELCOME_COPY.states.watching };
      }
      // "Just started" marks the first episode alone
      if (next.seasonNumber === 1 && next.episodeNumber === 2) {
        return {
          kind: 'watching',
          label: WELCOME_COPY.watching.answers.started,
        };
      }
      const label =
        next.episodeNumber > 1
          ? fill(WELCOME_COPY.states.upTo, {
              code: episodeCode({
                episodeNumber: next.episodeNumber - 1,
                seasonNumber: next.seasonNumber,
              }),
            })
          : next.seasonNumber > 1
            ? fill(WELCOME_COPY.states.upToSeason, { n: next.seasonNumber - 1 })
            : WELCOME_COPY.states.watching;
      return { kind: 'watching', label };
    }
  }
}
