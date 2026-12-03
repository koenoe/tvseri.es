import {
  SERIES_CIRCLE_STATE_ORDER,
  type SeriesCirclePerson,
  type SeriesCircleState,
} from '@tvseri.es/schemas';

import {
  checkGlyph,
  heartGlyph,
  plusGlyph,
  progressGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';

/**
 * Your circle's rules, pure: who the line names and how many the opener
 * counts, and the sheet's groups. People come closest taste match first
 * (the API's order), and that order is kept everywhere.
 */

/** How many the line names: a phone one person fewer */
const NAMED = { desktop: 2, phone: 1 } as const;

/**
 * Shown at one width only, for what a phone's one name fewer changes: the
 * second name, and each width's own "+N" (the one source of that rule for
 * the line, its ghost and the opener)
 */
export const WIDTH_ONLY = {
  desktop: 'max-md:hidden',
  phone: 'md:hidden',
} as const;

type Rest = Readonly<{
  /** "+N in your circle" on desktop, 0: no opener there */
  desktop: number;
  /** The same on a phone, which names one person fewer */
  phone: number;
}>;

export type CircleNaming = Readonly<{
  /** Two at most, closest match first; a phone shows the first */
  named: ReadonlyArray<SeriesCirclePerson>;
  rest: Rest;
}>;

/**
 * The line: the closest matches who like, watch or finished the show;
 * someone who only wants to watch it is named only when nobody has a
 * stronger state. Everyone else, every state, is the "+N".
 */
export function nameCircle(
  people: ReadonlyArray<SeriesCirclePerson>,
): CircleNaming {
  const taste = people.filter(({ state }) => state !== 'wants');
  const named = (taste.length > 0 ? taste : people).slice(0, NAMED.desktop);
  return {
    named,
    rest: {
      desktop: people.length - named.length,
      phone: people.length - Math.min(NAMED.phone, named.length),
    },
  };
}

type StateLook = Readonly<{
  /** The sheet's group and its rows' last line: "Likes it" */
  label: string;
  /** After a name on the line: "likes it" */
  line: string;
  /** The rows' 13px icon */
  glyph: Glyph | ToggleGlyph;
  /** The icon's colour, when not the line's */
  tone?: string;
}>;

/** How each state reads and looks (their order and shelves: `SERIES_CIRCLE_STATES`) */
export const CIRCLE_STATE_LOOK: Readonly<Record<SeriesCircleState, StateLook>> =
  {
    favourite: { glyph: heartGlyph, label: 'Likes it', line: 'likes it' },
    finished: { glyph: checkGlyph, label: 'Finished', line: 'finished it' },
    wants: {
      glyph: plusGlyph,
      label: 'Wants to watch',
      line: 'wants to watch it',
    },
    // cyan, as the Circle's Watching line
    watching: {
      glyph: progressGlyph,
      label: 'Watching',
      line: 'is watching it',
      tone: 'text-cyan',
    },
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
  return SERIES_CIRCLE_STATE_ORDER.flatMap((state) => {
    const inState = people.filter((person) => person.state === state);
    return inState.length > 0
      ? [{ label: CIRCLE_STATE_LOOK[state].label, people: inState, state }]
      : [];
  });
}
