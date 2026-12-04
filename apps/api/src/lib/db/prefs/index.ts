import {
  ConditionalCheckFailedException,
  GetItemCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import {
  type EpisodeCode,
  episodeCode,
  type PausedChoice,
  type SeriesPrefs,
  type StoppedAt,
  type UpdateSeriesPrefs,
  type WatchedItem,
} from '@tvseri.es/schemas';
import { endsWait, isStopped, SNOOZE_MS } from '@tvseri.es/utils';
import { Resource } from 'sst';

import { batchGet } from '../batch';
import client from '../client';
import { PREF_SERIES_PREFIX, parsePrefSk, prefSk, userPk } from '../list/keys';
import { queryAll } from '../query';

/**
 * Per-user, per-show prefs live in the Lists table next to the list items:
 * `pk USER#<userId>`, `sk PREF#SERIES#<seriesId>`. They carry no GSI keys, so
 * no list index ever sees them. Any Query on `pk = USER#...` must therefore
 * use `begins_with(sk, 'LIST#')` (or `PREF#`). Delete account removes them
 * with the rest of the partition.
 */
export const prefsKey = (userId: string, seriesId: number) => ({
  pk: userPk(userId),
  sk: prefSk(seriesId),
});

type StoredPrefs = Readonly<{
  firstTrackingAnsweredAt?: number;
  neverAskBefore?: boolean;
  /** `'hide'` on rows from before Stopped: a stop (`isStopped`) */
  paused?: PausedChoice | 'hide';
  pausedAt?: number;
  seriesId?: number;
  skipped?: ReadonlySet<string>;
  /** Only with `'snooze'` */
  snoozedUntil?: number;
  stoppedAt?: StoppedAt;
  waitAt?: number;
  waitSeason?: number;
  waitUntil?: string;
}>;

/** A show with no prefs record: the prefs every read stands in */
export const EMPTY_PREFS: SeriesPrefs = {
  firstTrackingAnsweredAt: null,
  neverAskBefore: false,
  paused: null,
  pausedAt: null,
  skipped: [],
  snoozedUntil: null,
  stoppedAt: null,
  waitSeason: null,
};

/** The answer a stored `paused` is: a hide stored before Stopped is the stop it is */
const pausedOf = (stored: StoredPrefs): SeriesPrefs['paused'] =>
  isStopped(stored)
    ? 'stop'
    : stored.paused === 'keep' || stored.paused === 'snooze'
      ? stored.paused
      : null;

export const toSeriesPrefs = (stored: StoredPrefs | undefined): SeriesPrefs =>
  stored
    ? {
        firstTrackingAnsweredAt: stored.firstTrackingAnsweredAt ?? null,
        neverAskBefore: stored.neverAskBefore === true,
        paused: pausedOf(stored),
        pausedAt: stored.pausedAt ?? null,
        skipped: [...(stored.skipped ?? [])].sort() as EpisodeCode[],
        snoozedUntil:
          stored.paused === 'snooze' ? (stored.snoozedUntil ?? null) : null,
        stoppedAt: stored.stoppedAt ?? null,
        waitSeason:
          stored.waitSeason === undefined
            ? null
            : {
                at: stored.waitAt ?? 0,
                season: stored.waitSeason,
                until: stored.waitUntil ?? null,
              },
      }
    : EMPTY_PREFS;

/** `consistent`: list placement, which must see a skip made just before */
export const getSeriesPrefs = async (
  userId: string,
  seriesId: number,
  { consistent = false }: Readonly<{ consistent?: boolean }> = {},
) => {
  const result = await client.send(
    new GetItemCommand({
      ConsistentRead: consistent,
      Key: marshall(prefsKey(userId, seriesId)),
      TableName: Resource.Lists.name,
    }),
  );
  return toSeriesPrefs(
    result.Item ? (unmarshall(result.Item) as StoredPrefs) : undefined,
  );
};

/**
 * A prefs change as stored: the route dates the wait (`waitSeason`) from the
 * season's episodes, and places a stop (`stoppedAt`, null with nothing
 * regular watched) from the watched items
 */
export type PrefsUpdate = Omit<UpdateSeriesPrefs, 'waitSeason'> &
  Readonly<{
    waitSeason?: Readonly<{ season: number; until: string | null }> | null;
    stoppedAt?: StoppedAt | null;
  }>;

type Expression = Readonly<{
  set: ReadonlyArray<string>;
  remove: ReadonlyArray<string>;
  values: Readonly<Record<string, unknown>>;
}>;

const WAIT_ATTRIBUTES = ['waitSeason', 'waitAt', 'waitUntil'] as const;

const buildUpdate = (
  update: Omit<PrefsUpdate, 'unskip'>,
  seriesId: number,
  now: number,
): Expression => {
  const set = ['seriesId = :seriesId', 'updatedAt = :now'];
  const remove: string[] = [];
  const values: Record<string, unknown> = {
    ':now': now,
    ':seriesId': seriesId,
  };

  if (update.firstTrackingAnswered === true) {
    set.push(
      'firstTrackingAnsweredAt = if_not_exists(firstTrackingAnsweredAt, :now)',
    );
  } else if (update.firstTrackingAnswered === false) {
    remove.push('firstTrackingAnsweredAt');
  }

  if (update.neverAskBefore === true) {
    set.push('neverAskBefore = :true');
    values[':true'] = true;
  } else if (update.neverAskBefore === false) {
    remove.push('neverAskBefore');
  }

  // `stoppedAt` outlives the stop (a stop at the same place keeps its date),
  // so ending one never removes it
  if (update.paused) {
    set.push('paused = :paused', 'pausedAt = :now');
    values[':paused'] = update.paused;
  } else if (update.paused === null) {
    remove.push('paused', 'pausedAt');
  }
  // a snooze is dated here, never by the client; any other answer ends it
  if (update.paused === 'snooze') {
    set.push('snoozedUntil = :snoozedUntil');
    values[':snoozedUntil'] = now + SNOOZE_MS;
    // a set-aside show waits for nothing
    remove.push(...WAIT_ATTRIBUTES);
  } else if (update.paused !== undefined) {
    remove.push('snoozedUntil');
  }
  if (update.paused === 'stop') {
    if (update.stoppedAt) {
      set.push('stoppedAt = :stoppedAt');
      values[':stoppedAt'] = update.stoppedAt;
    } else {
      remove.push('stoppedAt');
    }
    // a stopped show waits for nothing
    remove.push(...WAIT_ATTRIBUTES);
  }

  if (update.waitSeason) {
    set.push('waitSeason = :waitSeason', 'waitAt = :now');
    values[':waitSeason'] = update.waitSeason.season;
    if (update.waitSeason.until) {
      set.push('waitUntil = :waitUntil');
      values[':waitUntil'] = update.waitSeason.until;
    } else {
      remove.push('waitUntil');
    }
  } else if (update.waitSeason === null) {
    remove.push(...WAIT_ATTRIBUTES);
  }

  return { remove, set, values };
};

/**
 * Applies a partial update and returns the prefs as stored. Upserts the
 * record. Skips are ADDed to and DELETEd from a string set, so concurrent
 * changes from two devices don't overwrite each other. DynamoDB can't ADD
 * and DELETE the same attribute in one update, so unskips are a second call.
 */
export const updateSeriesPrefs = async (
  userId: string,
  seriesId: number,
  { unskip, ...update }: PrefsUpdate,
): Promise<SeriesPrefs> => {
  const now = Date.now();
  const built = buildUpdate(update, seriesId, now);
  const { remove, set } = built;
  const values = {
    ...built.values,
    ...(update.skip && { ':skip': new Set(update.skip) }),
  };

  const result = await client.send(
    new UpdateItemCommand({
      ExpressionAttributeValues: marshall(values),
      Key: marshall(prefsKey(userId, seriesId)),
      ReturnValues: 'ALL_NEW',
      TableName: Resource.Lists.name,
      UpdateExpression: [
        `SET ${set.join(', ')}`,
        remove.length > 0 ? `REMOVE ${remove.join(', ')}` : '',
        update.skip ? 'ADD skipped :skip' : '',
      ]
        .filter(Boolean)
        .join(' '),
    }),
  );

  if (!unskip) {
    return toSeriesPrefs(unmarshall(result.Attributes!) as StoredPrefs);
  }

  const unskipped = await client.send(
    new UpdateItemCommand({
      ExpressionAttributeValues: marshall({ ':unskip': new Set(unskip) }),
      Key: marshall(prefsKey(userId, seriesId)),
      ReturnValues: 'ALL_NEW',
      TableName: Resource.Lists.name,
      UpdateExpression: 'DELETE skipped :unskip',
    }),
  );
  return toSeriesPrefs(unmarshall(unskipped.Attributes!) as StoredPrefs);
};

/**
 * Marking a skipped episode watched un-skips it (same request). Only touches
 * a record that has skips: a show without any costs one failed conditional
 * write and creates nothing.
 */
const clearSkippedForSeries = async (
  userId: string,
  seriesId: number,
  codes: ReadonlyArray<string>,
) => {
  if (codes.length === 0) {
    return;
  }
  try {
    await client.send(
      new UpdateItemCommand({
        ConditionExpression: 'attribute_exists(skipped)',
        ExpressionAttributeValues: marshall({ ':codes': new Set(codes) }),
        Key: marshall(prefsKey(userId, seriesId)),
        TableName: Resource.Lists.name,
        UpdateExpression: 'DELETE skipped :codes',
      }),
    );
  } catch (error) {
    if (!(error instanceof ConditionalCheckFailedException)) {
      throw error;
    }
  }
};

type MarkedItem = Pick<
  WatchedItem,
  'episodeNumber' | 'seasonNumber' | 'seriesId' | 'userId'
>;

/** Just-written watched items per user and show */
const bySeries = (items: ReadonlyArray<MarkedItem>) => {
  const groups = new Map<
    string,
    { userId: string; seriesId: number; items: MarkedItem[] }
  >();
  for (const item of items) {
    const key = `${item.userId}#${item.seriesId}`;
    const group = groups.get(key) ?? {
      items: [],
      seriesId: item.seriesId,
      userId: item.userId,
    };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
};

/** Un-skips every episode in a set of just-written watched items */
export const clearSkipped = async (items: ReadonlyArray<MarkedItem>) => {
  await Promise.all(
    bySeries(items).map((group) =>
      clearSkippedForSeries(
        group.userId,
        group.seriesId,
        group.items.map((item) => episodeCode(item)),
      ),
    ),
  );
};

/**
 * Un-skips the given episodes per show, for a caller that read the prefs
 * already and knows which are skipped (an import): no write for the rest
 */
export const clearSkippedCodes = async (
  userId: string,
  codesBySeries: ReadonlyMap<number, ReadonlySet<string>>,
) => {
  await Promise.all(
    [...codesBySeries].map(([seriesId, codes]) =>
      clearSkippedForSeries(userId, seriesId, [...codes]),
    ),
  );
};

/**
 * Watching a stopped or snoozed show again ends the stop or snooze as Keep,
 * so Paused asks only after more watching; a stop's place stays
 * (`stoppedAt`), so Undo of that mark stops it at the same place and month.
 * Only a record that is stopped (a hide from before Stopped too,
 * `isStopped`) or snoozed (`before`: snoozed before that time): any other
 * show costs one failed conditional write and creates nothing.
 */
const endPause = async (
  userId: string,
  seriesId: number,
  { before, stops }: Readonly<{ before?: number; stops: boolean }>,
) => {
  try {
    await client.send(
      new UpdateItemCommand({
        ConditionExpression: [
          stops ? 'paused IN (:stop, :hide, :snooze)' : 'paused = :snooze',
          before === undefined ? '' : 'pausedAt < :before',
        ]
          .filter(Boolean)
          .join(' AND '),
        ExpressionAttributeValues: marshall({
          ':keep': 'keep',
          ':now': Date.now(),
          ':snooze': 'snooze',
          ...(stops && { ':hide': 'hide', ':stop': 'stop' }),
          ...(before !== undefined && { ':before': before }),
        }),
        Key: marshall(prefsKey(userId, seriesId)),
        TableName: Resource.Lists.name,
        UpdateExpression:
          'SET paused = :keep, pausedAt = :now REMOVE snoozedUntil',
      }),
    );
  } catch (error) {
    if (!(error instanceof ConditionalCheckFailedException)) {
      throw error;
    }
  }
};

/**
 * Watching the season you wait for means you started: the wait ends.
 * Conditional on the wait read before (`endWaits`), so a wait chosen again
 * meanwhile stays.
 */
const endWait = async (
  userId: string,
  seriesId: number,
  season: number,
  watchedAt: number,
) => {
  try {
    await client.send(
      new UpdateItemCommand({
        ConditionExpression: 'waitSeason = :season AND waitAt < :watchedAt',
        ExpressionAttributeValues: marshall({
          ':season': season,
          ':watchedAt': watchedAt,
        }),
        Key: marshall(prefsKey(userId, seriesId)),
        TableName: Resource.Lists.name,
        UpdateExpression: `REMOVE ${WAIT_ATTRIBUTES.join(', ')}`,
      }),
    );
  } catch (error) {
    if (!(error instanceof ConditionalCheckFailedException)) {
      throw error;
    }
  }
};

type WatchedMark = MarkedItem & Pick<WatchedItem, 'watchedAt'>;

/**
 * Ends the waits these watches start (`endsWait`): the batch's shows'
 * prefs read once (consistently: a wait chosen a moment before counts),
 * then a write only where a watch ends a wait, so a sync of hundreds of
 * shows without waits writes nothing
 */
export const endWaits = async (items: ReadonlyArray<WatchedMark>) => {
  const byUser = new Map<string, WatchedMark[]>();
  for (const item of items) {
    if (item.seasonNumber > 0) {
      byUser.set(item.userId, [...(byUser.get(item.userId) ?? []), item]);
    }
  }
  const writes = await Promise.all(
    [...byUser].map(async ([userId, watches]) => {
      const prefs = await getSeriesPrefsMany(
        userId,
        [...new Set(watches.map((item) => item.seriesId))],
        { consistent: true },
      );
      return watches.filter((item) =>
        endsWait(prefs.get(item.seriesId)?.waitSeason, item),
      );
    }),
  );
  // One write per show: its newest watch that ends the wait
  const newest = new Map<string, WatchedMark>();
  for (const item of writes.flat()) {
    const key = `${item.userId}#${item.seriesId}`;
    const seen = newest.get(key);
    if (!seen || seen.watchedAt < item.watchedAt) {
      newest.set(key, item);
    }
  }
  await Promise.all(
    [...newest.values()].map((item) =>
      endWait(item.userId, item.seriesId, item.seasonNumber, item.watchedAt),
    ),
  );
};

/**
 * The prefs side of new watching (a user's mark, a Plex scrobble): the
 * episodes are un-skipped, and a stopped or snoozed show with a regular
 * episode among them is watched again (`endPause`), whatever date the mark
 * carries: the press is present-day action. Imports and Undo putting marks
 * back only un-skip (`clearSkipped`): they restore history, they are no new
 * watching. A special alone ends nothing. Which writers end waits is the
 * watch log's `RULES` (`endWaits`).
 */
export const afterWatching = async (items: ReadonlyArray<MarkedItem>) => {
  await Promise.all([
    clearSkipped(items),
    ...bySeries(items.filter((item) => item.seasonNumber > 0)).map((group) =>
      endPause(group.userId, group.seriesId, { stops: true }),
    ),
  ]);
};

/**
 * A streaming service's sync is new watching only from the moment it was
 * watched: a snooze ends (as Keep) only by a regular episode watched after
 * it was chosen, so history synced late can't undo it. A stop stays: only
 * the member's own marks end one. One conditional write per show, at its
 * newest regular watch.
 * @public until the watch log's sync rule calls it (shelves/placement)
 */
export const endSnoozesBySync = async (
  items: ReadonlyArray<MarkedItem & Pick<WatchedItem, 'watchedAt'>>,
) => {
  const newest = new Map<string, MarkedItem & Pick<WatchedItem, 'watchedAt'>>();
  for (const item of items) {
    const key = `${item.userId}#${item.seriesId}`;
    const seen = newest.get(key);
    if (item.seasonNumber > 0 && (!seen || seen.watchedAt < item.watchedAt)) {
      newest.set(key, item);
    }
  }
  await Promise.all(
    [...newest.values()].map((item) =>
      endPause(item.userId, item.seriesId, {
        before: item.watchedAt,
        stops: false,
      }),
    ),
  );
};

/**
 * Puts skips back (Undo of an import that cleared them). Only on a record
 * that still exists: a show whose prefs are gone gets no new one.
 */
export const restoreSkipped = async (
  userId: string,
  seriesId: number,
  codes: ReadonlyArray<string>,
) => {
  if (codes.length === 0) {
    return;
  }
  try {
    await client.send(
      new UpdateItemCommand({
        ConditionExpression: 'attribute_exists(pk)',
        ExpressionAttributeValues: marshall({
          ':codes': new Set(codes),
          ':now': Date.now(),
        }),
        Key: marshall(prefsKey(userId, seriesId)),
        TableName: Resource.Lists.name,
        // Stamped like the prefs route: the nightly job re-checks the show
        UpdateExpression: 'SET updatedAt = :now ADD skipped :codes',
      }),
    );
  } catch (error) {
    if (!(error instanceof ConditionalCheckFailedException)) {
      throw error;
    }
  }
};

/**
 * The prefs of many shows in batched reads (BatchGetItem); shows without prefs are absent
 * from the map. `consistent`: as `getSeriesPrefs`.
 */
export const getSeriesPrefsMany = async (
  userId: string,
  seriesIds: ReadonlyArray<number>,
  { consistent = false }: Readonly<{ consistent?: boolean }> = {},
) => {
  const items = await batchGet(
    Resource.Lists.name,
    seriesIds.map((seriesId) => marshall(prefsKey(userId, seriesId))),
    consistent ? { ConsistentRead: true } : {},
  );
  return new Map(
    items.map((item) => {
      const stored = unmarshall(item) as StoredPrefs & { sk: string };
      return [
        Number(stored.sk.slice(PREF_SERIES_PREFIX.length)),
        toSeriesPrefs(stored),
      ] as const;
    }),
  );
};

/**
 * Every show's prefs of a user, in one Query of their prefs rows (small and
 * few): what a profile build reads for all its shows at once (in progress,
 * the watchlist, the finished ones), cheaper than a key per show
 */
export const getAllSeriesPrefs = async (
  userId: string,
): Promise<ReadonlyMap<number, SeriesPrefs>> => {
  const items = await queryAll<StoredPrefs & Readonly<{ sk: string }>>({
    ExpressionAttributeValues: marshall({
      ':pk': userPk(userId),
      ':prefix': PREF_SERIES_PREFIX,
    }),
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    TableName: Resource.Lists.name,
  });
  const prefs = new Map<number, SeriesPrefs>();
  for (const item of items) {
    const seriesId = parsePrefSk(item.sk);
    if (seriesId !== null) {
      prefs.set(seriesId, toSeriesPrefs(item));
    }
  }
  return prefs;
};

/**
 * The user's shows whose prefs changed since `since` (`updatedAt`, stamped
 * by every change made through the prefs route), with their prefs: one
 * consistent Query of the user's prefs rows, which are small and few. For
 * the nightly job's re-check of shows whose skips may not have been placed.
 */
export const getSeriesPrefsChangedSince = async (
  userId: string,
  since: number,
): Promise<ReadonlyMap<number, SeriesPrefs>> => {
  const items = await queryAll<StoredPrefs & Readonly<{ sk: string }>>({
    ConsistentRead: true,
    ExpressionAttributeValues: marshall({
      ':pk': userPk(userId),
      ':prefix': PREF_SERIES_PREFIX,
      ':since': since,
    }),
    FilterExpression: 'updatedAt >= :since',
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    TableName: Resource.Lists.name,
  });
  const changed = new Map<number, SeriesPrefs>();
  for (const item of items) {
    const seriesId = parsePrefSk(item.sk);
    if (seriesId !== null) {
      changed.set(seriesId, toSeriesPrefs(item));
    }
  }
  return changed;
};

/**
 * Two id sets off the user's prefs rows, in one Query (they are small and
 * few), each sorted:
 * - `promptDone`: the shows whose "Seen it before?" is done without a
 *   regular episode watched: one skipped (all of a show can be skipped,
 *   none watched), or the prompt answered (Not now too, on any device).
 *   With the watched shows (`readStartedIds`) they make `/me/library-ids`'
 *   `started`, so the page hides the prompt before its first paint.
 * - `stopped`: the shows they stopped (`isStopped`, hides from before
 *   Stopped too), for the taste match and the relation pills.
 */
export const readPrefIds = async (
  userId: string,
): Promise<
  Readonly<{
    promptDone: ReadonlyArray<number>;
    stopped: ReadonlyArray<number>;
  }>
> => {
  const items = await queryAll<StoredPrefs & Readonly<{ sk: string }>>({
    ExpressionAttributeValues: marshall({
      ':pk': userPk(userId),
      ':prefix': PREF_SERIES_PREFIX,
    }),
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    TableName: Resource.Lists.name,
  });
  const promptDone: number[] = [];
  const stopped: number[] = [];
  for (const item of items) {
    const seriesId = parsePrefSk(item.sk);
    if (seriesId === null) continue;
    const skippedRegular = [...(item.skipped ?? [])].some(
      (code) => !code.startsWith('S00'),
    );
    if (skippedRegular || item.firstTrackingAnsweredAt !== undefined) {
      promptDone.push(seriesId);
    }
    if (isStopped(item)) {
      stopped.push(seriesId);
    }
  }
  const byId = (a: number, b: number) => a - b;
  return { promptDone: promptDone.sort(byId), stopped: stopped.sort(byId) };
};
