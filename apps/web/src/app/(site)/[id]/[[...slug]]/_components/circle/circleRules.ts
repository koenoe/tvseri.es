import {
  SERIES_CIRCLE_STATES,
  type SeriesCirclePerson,
  type SeriesCircleState,
} from '@tvseri.es/schemas';

/**
 * Your circle's rules, pure: who the line names and how many the opener
 * counts, and the sheet's groups. People come closest taste match first
 * (the API's order), and that order is kept everywhere.
 */

/** Names on desktop; a phone names the first only */
const NAMED = 2;

type Rest = Readonly<{
  /** "+N in your circle" on desktop, 0: no opener there */
  desktop: number;
  /** The same on a phone, which names one person fewer */
  phone: number;
}>;

export type CircleLine = Readonly<{
  /** Two at most, closest match first; a phone shows the first */
  named: ReadonlyArray<SeriesCirclePerson>;
  rest: Rest;
}>;

/**
 * The line: the closest matches who love, watch or finished the show;
 * someone who only wants to watch it is named only when nobody has a
 * stronger state. Everyone else, every state, is the "+N".
 */
export function circleLine(
  people: ReadonlyArray<SeriesCirclePerson>,
): CircleLine {
  const taste = people.filter(({ state }) => state !== 'wants');
  const named = (taste.length > 0 ? taste : people).slice(0, NAMED);
  return {
    named,
    rest: {
      desktop: people.length - named.length,
      phone: people.length - Math.min(1, named.length),
    },
  };
}

/** How a state reads: on the line after a name, and as the sheet's label */
export const STATE_COPY: Readonly<
  Record<SeriesCircleState, Readonly<{ line: string; label: string }>>
> = {
  finished: { label: 'Finished', line: 'finished it' },
  loves: { label: 'Loves it', line: 'loves it' },
  wants: { label: 'Wants to watch', line: 'wants to watch it' },
  watching: { label: 'Watching', line: 'is watching it' },
};

export type CircleGroup = Readonly<{
  label: string;
  people: ReadonlyArray<SeriesCirclePerson>;
  state: SeriesCircleState;
}>;

/** The sheet: one group per state anyone has, strongest first */
export function circleGroups(
  people: ReadonlyArray<SeriesCirclePerson>,
): ReadonlyArray<CircleGroup> {
  return SERIES_CIRCLE_STATES.flatMap((state) => {
    const inState = people.filter((person) => person.state === state);
    return inState.length > 0
      ? [{ label: STATE_COPY[state].label, people: inState, state }]
      : [];
  });
}
