import type { AppConnectionCard } from '@tvseri.es/schemas';

/** What the foot reads of a service's card (`cardOf`) */
export type FootCard = Readonly<{
  /** How far back, while a first sync waits for its Sync now */
  scope: unknown;
  state: AppConnectionCard['state'];
  sync: Readonly<{ running: number | null }> | null;
}>;

export type HistoryFoot = Readonly<{
  label: string;
  line: string | null;
  primary: boolean;
}>;

/** The step's foot (`passes-spec` §4.1): leaving for Home, and what comes in meanwhile */
const FOOT = {
  home: 'Go to Home',
  keepsComing: 'Your history keeps coming in.',
  skip: 'Skip to Home',
  waiting: 'Nothing comes in until Sync now.',
} as const;

/**
 * The welcome's history step foot, on the web and in the app: Skip to Home
 * before anything is connected; after, Go to Home, with whether anything
 * comes in yet. It leads the step once history comes in and no pass is
 * left to press: no first sync waiting for its Sync now.
 */
export function historyFoot(
  cards: ReadonlyArray<FootCard>,
  plexConnected: boolean,
): HistoryFoot {
  const linked = cards.filter(({ state }) => state !== 'none');
  if (linked.length === 0 && !plexConnected) {
    return { label: FOOT.skip, line: null, primary: false };
  }
  const flowing =
    plexConnected ||
    linked.some(
      ({ state, sync }) => state === 'on' || (sync?.running ?? null) !== null,
    );
  return {
    label: FOOT.home,
    line: flowing ? FOOT.keepsComing : FOOT.waiting,
    // Never beside "Nothing comes in until Sync now.": a failed first run
    // asks no How far back, yet nothing comes in
    primary: flowing && !cards.some(({ scope }) => scope !== null),
  };
}

/**
 * The foot before the cards stream in, from the server's "something is
 * connected" (`historySettled`): it never leads, as a first sync may still
 * wait for its Sync now, and says no line it can't know yet.
 */
export function footBeforeRead(done: boolean): HistoryFoot {
  return done
    ? { label: FOOT.home, line: null, primary: false }
    : historyFoot([], false);
}
