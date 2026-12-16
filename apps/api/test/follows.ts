import { buildRollups } from '@/lib/rollups';

import { db } from './db';
import { fakeShow } from './fixtures/tmdb';
import { listItem, seedWatched } from './library';

export const personId = (name: string) =>
  `01JUSER${name.toUpperCase().padEnd(19, 'X')}`;

/** A follow item as `follow()` writes it, at a given moment */
export const seedFollow = (from: string, to: string, at: number) =>
  db.seed('Follow', [
    {
      createdAt: at,
      followerId: from,
      followingId: to,
      gsi1pk: `USER#${to}#FOLLOWERS`,
      gsi1sk: `${at}#${from}`,
      gsi2pk: `USER#${from}#FOLLOWING`,
      gsi2sk: `${at}#${to}`,
      pk: `FOLLOW#${from}#${to}`,
      sk: `FOLLOW#${from}#${to}`,
    },
  ]);

/** A stop with no place stored (pressed with nothing regular watched) */
export const unplacedStopPref = (userId: string, seriesId: number) => ({
  paused: 'stop',
  pausedAt: 1,
  pk: `USER#${userId}`,
  sk: `PREF#SERIES#${seriesId}`,
});

export const stoppedPref = (
  userId: string,
  seriesId: number,
  code: string,
) => ({
  paused: 'stop',
  pausedAt: 2,
  pk: `USER#${userId}`,
  sk: `PREF#SERIES#${seriesId}`,
  stoppedAt: { at: 2, code },
});

/**
 * Someone watching a series as Up next reads it: its facts (one season of
 * three out), S01E01 watched at `at` and the series In progress since then
 */
export const seedWatching = (userId: string, seriesId: number, at: number) => {
  seedStarted(userId, seriesId, at);
  db.seed('Lists', [listItem(userId, 'IN_PROGRESS', seriesId, at)]);
};

/** `seedWatching` for a series whose list item is seeded already */
export const seedStarted = (userId: string, seriesId: number, at: number) => {
  fakeShow({ id: seriesId, seasons: [{ airDate: '2026-01-01', episodes: 3 }] });
  seedWatched(userId, seriesId, [[1, 1]], new Date(at).toISOString());
};

/** The nightly job's per-series summaries of everything seeded as watched */
export const seedRollups = (userId: string) => {
  const items = (
    db.dump('Watched') as Array<
      Readonly<{
        episodeNumber: number;
        pk: string;
        seasonNumber: number;
        seriesId: number;
        watchedAt: number;
      }>
    >
  ).filter((item) => item.pk === `USER#${userId}`);
  const bySeries = new Map<number, { items: typeof items }>();
  for (const item of items) {
    const entry = bySeries.get(item.seriesId) ?? { items: [] };
    bySeries.set(item.seriesId, { items: [...entry.items, item] });
  }
  return buildRollups(userId, bySeries, Date.now());
};
