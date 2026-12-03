import { db } from './db';

/** A test person's user id from a short name: `personId('mara')` */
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

/** The prefs item of an In progress show its owner hid ("Hide") */
/** A stop as stored before Stopped existed: a Hide, with no place */
export const hiddenPref = (userId: string, seriesId: number) => ({
  paused: 'hide',
  pausedAt: 1,
  pk: `USER#${userId}`,
  sk: `PREF#SERIES#${seriesId}`,
});

/** A stop at `code` */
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
