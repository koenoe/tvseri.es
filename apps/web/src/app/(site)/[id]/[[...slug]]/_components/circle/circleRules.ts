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
  stopGlyph,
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
    // its season when known (`stateLine`, `stateLabel`): "stopped after S1"
    stopped: { glyph: stopGlyph, label: 'Stopped', line: 'stopped it' },
    'up-to-date': {
      glyph: checkGlyph,
      label: 'Up to date',
      line: 'is up to date',
    },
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

/** A state's words: drawn (`text`), and read in full (`spoken`) */
export type StateWords = Readonly<{ text: string; spoken: string }>;

/**
 * A stop's season after its verb: "after S1" at the season's last episode,
 * "in S2" mid-season; read "after season 1". The episode and the date live
 * on their Library: short, and nothing to argue with.
 */
function stopWords(
  person: SeriesCirclePerson,
  verb: string,
): StateWords | null {
  const { stopped } = person;
  if (!stopped) {
    return null;
  }
  const where = stopped.after ? 'after' : 'in';
  return {
    spoken: `${verb} ${where} season ${stopped.season}`,
    text: `${verb} ${where} S${stopped.season}`,
  };
}

/** After a name on the line: "likes it", "stopped after S1" */
export function stateLine(person: SeriesCirclePerson): StateWords {
  const plain = CIRCLE_STATE_LOOK[person.state].line;
  return (
    (person.state === 'stopped' && stopWords(person, 'stopped')) || {
      spoken: plain,
      text: plain,
    }
  );
}

/** A sheet row's last line: "Likes it", "Stopped in S2" */
export function stateLabel(person: SeriesCirclePerson): StateWords {
  const plain = CIRCLE_STATE_LOOK[person.state].label;
  return (
    (person.state === 'stopped' && stopWords(person, 'Stopped')) || {
      spoken: plain,
      text: plain,
    }
  );
}
