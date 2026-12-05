import { CATCHING_UP_MIN } from '@tvseri.es/constants';
import type { OutNowItem } from '@tvseri.es/schemas';
import { seasonBounds } from '../series/episodeKind';
import { DAY_MS } from '../time/utc';
import {
  identity,
  isCutShort,
  isSetAside,
  latestOf,
  minutesOf,
  minutesOfOne,
  seasonUnwatched,
} from './shared';
import { codeOf, type ShowState } from './showState';

/** How long an aired episode or season is Out now */
const OUT_NOW_DAYS = 14;

/** Out now: the latest episode aired within the last 14 days */
const isOutNow = (latest: NonNullable<ShowState['latest']>, now: number) =>
  now - Date.parse(latest.airDate) <= OUT_NOW_DAYS * DAY_MS;

/**
 * The season that became all out within the last 14 days and has 3+
 * unwatched episodes: its last episode is the latest to air, or the last
 * one that ever will (a show cancelled with episodes left: `cancelled`,
 * counting only the episodes that made it).
 */
export const completeSeason = (state: ShowState, now: number) => {
  const latest = latestOf(state);
  const since = latest ? state.allOut.get(latest.season)?.since : undefined;
  // all out before anything the facts date: long past Out now's 14 days
  if (!latest || !since) {
    return null;
  }
  const { last } = seasonBounds(state.facts.seasons, latest.season);
  const cancelled = isCutShort(state, latest.season);
  const left = seasonUnwatched(state, latest.season).filter(
    (episode) => episode.episode <= latest.episode,
  );
  // Out now from the day it became all out (three quiet weeks after its
  // last episode, when nothing else said so)
  return (latest.episode === last || cancelled) &&
    isOutNow({ ...latest, airDate: since }, now) &&
    left.length >= CATCHING_UP_MIN
    ? { airDate: since, cancelled, left, season: latest.season }
    : null;
};

export const buildOutNow = (
  states: ReadonlyArray<ShowState>,
  now: number,
): OutNowItem[] => {
  const rows: OutNowItem[] = [];

  for (const state of states) {
    if (isSetAside(state)) continue;
    const done = completeSeason(state, now);

    if (done) {
      rows.push({
        ...identity(state),
        airDate: done.airDate,
        episodes: done.left.length,
        kind: 'season-complete',
        runtimeMinutes: minutesOf(state, done.left),
        season: done.season,
        ...(done.cancelled && { cancelled: true }),
      });
      continue;
    }

    const { latest } = state;
    if (!latest) continue;
    const waiting = state.unwatched.length;
    const latestIsWaiting = state.unwatched.some(
      (episode) =>
        episode.season === latest.season && episode.episode === latest.episode,
    );
    if (
      waiting > 0 &&
      waiting < CATCHING_UP_MIN &&
      latestIsWaiting &&
      isOutNow(latest, now)
    ) {
      rows.push({
        ...identity(state),
        airDate: latest.airDate,
        code: codeOf(latest),
        episode: latest.episode,
        kind: 'episode',
        runtimeMinutes: minutesOfOne(state, latest),
        season: latest.season,
      });
    }
  }

  return rows.sort((a, b) => b.airDate.localeCompare(a.airDate));
};
