import { newestFirst, reachedCredits } from '@/lib/connections/plays';

import type { DisneyTitle } from './titles';

/**
 * Disney+'s dated progress as plays. `userState` keeps one state per title:
 * where the last play stopped and when it ended, so a rewatch moves the date.
 */

export type DatedState = Readonly<{
  /** 0–100 */
  percent: number;
  /** Seconds in; 0 once finished or reset */
  playhead: number;
  /** Seconds left; null when the answer doesn't say */
  secondsRemaining: number | null;
  /** Epoch ms: when the last play ended */
  watchedAt: number;
}>;

type Play = Readonly<{
  finished: boolean;
  title: DisneyTitle;
  watchedAt: number;
}>;

/**
 * Disney+ parks a title it barely saw played at 3% with the playhead at 0,
 * and so does an autoplay rollover into the next episode
 */
const FLOOR_PERCENT = 3;

/**
 * Back to back: one episode ended about its runtime after the other. A
 * rollover skips the credits and a viewer may pause, so 15% or two minutes
 * either way, whichever is more.
 */
const GAP_SHARE = 0.15;
const GAP_SLACK_MS = 2 * 60_000;

const atFloor = ({ percent, playhead }: DatedState) =>
  percent <= FLOOR_PERCENT && playhead === 0;

/** Checked after the floor: a floor's "0 s left" would read as the credits */
const finishedAlone = (state: DatedState, title: DisneyTitle) => {
  if (state.percent === 100 && (state.secondsRemaining ?? 0) === 0) {
    return true;
  }
  const runtime =
    state.secondsRemaining === null
      ? (title.runtime ?? 0)
      : state.playhead + state.secondsRemaining;
  return reachedCredits({ position: state.playhead, runtime });
};

const backToBack = (earlier: number, later: number, runtimeSeconds: number) =>
  Math.abs(later - earlier - runtimeSeconds * 1000) <=
  Math.max(runtimeSeconds * 1000 * GAP_SHARE, GAP_SLACK_MS);

type Dated = Readonly<{ state: DatedState; title: DisneyTitle }>;

/**
 * Episodes of one series played back to back: each pair where the later one
 * ended its own runtime after the earlier. Both count, as the rollover left
 * the earlier one at its end and the later one played through.
 */
const rolledOver = (plays: ReadonlyArray<Dated>): ReadonlySet<string> => {
  const bySeries = new Map<string, Dated[]>();
  for (const play of plays) {
    const series = play.title.seriesId ?? play.title.series;
    if (play.title.season !== undefined && series) {
      bySeries.set(series, [...(bySeries.get(series) ?? []), play]);
    }
  }
  const rolled = new Set<string>();
  for (const episodes of bySeries.values()) {
    const ordered = [...episodes].sort(
      (a, b) =>
        a.state.watchedAt - b.state.watchedAt ||
        (a.title.key < b.title.key ? -1 : 1),
    );
    for (let at = 1; at < ordered.length; at++) {
      const earlier = ordered[at - 1] as Dated;
      const later = ordered[at] as Dated;
      const runtime = later.title.runtime;
      if (
        runtime &&
        backToBack(earlier.state.watchedAt, later.state.watchedAt, runtime)
      ) {
        rolled.add(earlier.title.key);
        rolled.add(later.title.key);
      }
    }
  }
  return rolled;
};

/**
 * Every dated title as a play, newest first. A floor episode counts only
 * when back to back with another of its series; a floor film never does.
 */
export const playsOf = (dated: ReadonlyArray<Dated>): Play[] => {
  const rolled = rolledOver(dated);
  return dated
    .map(({ state, title }) => ({
      finished: atFloor(state)
        ? title.season !== undefined && rolled.has(title.key)
        : finishedAlone(state, title),
      title,
      watchedAt: state.watchedAt,
    }))
    .sort((a, b) =>
      newestFirst(
        { key: a.title.key, watchedAt: a.watchedAt },
        { key: b.title.key, watchedAt: b.watchedAt },
      ),
    );
};
