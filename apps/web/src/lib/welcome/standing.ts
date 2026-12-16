import type { AppWelcomeState } from '@tvseri.es/schemas';
import { type ShelfPart, shelfPart } from '@tvseri.es/utils';

/**
 * How a series shows on a grid step: ticked (✓, counted on the step's
 * button), held (it counts on the other step: its words, no ✓, not
 * counted) or unpicked.
 */
export type WelcomeStanding = 'held' | 'ticked' | 'unpicked';

/**
 * The one rule behind a grid step's ✓ and its button's count, so the two
 * never disagree, and the same as the server's setup parts: each series
 * counts on one step, by its shelf (`shelfPart`). Where it was picked
 * doesn't move it; a partial watch picked on Watched lands Stopped, which
 * is Watched's. iOS replays it from `contract/rules/welcome-standing`.
 */
export function welcomeStanding(
  step: ShelfPart,
  state: AppWelcomeState,
): WelcomeStanding {
  if (!state) {
    return 'unpicked';
  }
  return shelfPart(state.kind) === step ? 'ticked' : 'held';
}

/**
 * The words a picked tile shows (`WELCOME_COPY` keys, the app's server
 * words): its own label where it counts; on Watching, a series that counts
 * on Watched ("Watched · Seen it all"); on Watched, one that counts on
 * Watching ("Watching · Up to S02E05")
 */
export type WelcomeTileWords = 'label' | 'onWatched' | 'onWatching';

export function welcomeTileWords(
  step: ShelfPart,
  state: AppWelcomeState,
): WelcomeTileWords | null {
  switch (welcomeStanding(step, state)) {
    case 'unpicked':
      return null;
    case 'ticked':
      return 'label';
    case 'held':
      return step === 'watching' ? 'onWatched' : 'onWatching';
  }
}

/** The steps' buttons ("Continue with 3"): the series each shows ticked */
export function pickedCounts(
  states: Iterable<AppWelcomeState>,
): Readonly<Record<ShelfPart, number>> {
  const counts = { watched: 0, watching: 0 };
  for (const state of states) {
    if (state) {
      const part = shelfPart(state.kind);
      if (part) {
        counts[part] += 1;
      }
    }
  }
  return counts;
}
