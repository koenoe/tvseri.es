import type { AppWelcomeState } from '@tvseri.es/schemas';

/** The welcome's two poster-grid steps */
type WelcomeGridStep = 'watched' | 'watching';

/**
 * How a series shows on a grid step: ticked (✓, counted on the step's
 * button), held (it belongs to the other step: its words, no ✓, not
 * counted) or unpicked.
 */
export type WelcomeStanding = 'held' | 'ticked' | 'unpicked';

/**
 * The one rule behind a grid step's ✓ and its button's count, so the two
 * never disagree. Watching comes before Watched and no series counts on
 * both: a series marked on Watched (a season stop included) or finished
 * belongs to Watched; one being watched, caught up or on the watchlist
 * belongs to Watching. iOS replays it from `contract/rules/welcome-standing`.
 */
export function welcomeStanding(
  step: WelcomeGridStep,
  state: AppWelcomeState,
  markedOnWatched: boolean,
): WelcomeStanding {
  if (!state) {
    return 'unpicked';
  }
  const home: WelcomeGridStep =
    markedOnWatched || state.kind === 'finished' ? 'watched' : 'watching';
  return home === step ? 'ticked' : 'held';
}

/** The steps' buttons ("Continue with 3"): the series each shows ticked */
export function pickedCounts(
  entries: Iterable<
    Readonly<{ markedOnWatched: boolean; state: AppWelcomeState }>
  >,
): Readonly<Record<WelcomeGridStep, number>> {
  let watching = 0;
  let watched = 0;
  for (const { markedOnWatched, state } of entries) {
    if (welcomeStanding('watching', state, markedOnWatched) === 'ticked') {
      watching += 1;
    } else if (
      welcomeStanding('watched', state, markedOnWatched) === 'ticked'
    ) {
      watched += 1;
    }
  }
  return { watched, watching };
}
