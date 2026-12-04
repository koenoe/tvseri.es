import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import type {
  LibraryOn,
  SeriesCircle,
  SeriesCirclePerson,
} from '@tvseri.es/schemas';
import {
  circleStateOf,
  isSnoozed,
  isStopped,
  lastWatchOf,
  stoppedAtOf,
  stoppedSeason,
} from '@tvseri.es/utils';
import { Resource } from 'sst';
import * as v from 'valibot';

import { CIRCLE_PEOPLE, peekCircleSnapshot } from '@/lib/circleSnapshot';
import { batchGet } from '@/lib/db/batch';
import { batchGetUsers } from '@/lib/db/follow';
import {
  listItemSk,
  parseListItemSk,
  prefSk,
  userPk,
} from '@/lib/db/list/keys';
import { readShowItems } from '@/lib/rollups';
import { getSeriesFacts } from '@/lib/seriesFacts';

/** The lists a state is read from; RESUMING_SOON is a subset of Up to date */
const LISTS = [
  'FAVORITES',
  'IN_PROGRESS',
  'UP_TO_DATE',
  'WATCHED',
  'WATCHLIST',
] as const;

const ItemSchema = v.object({
  paused: v.optional(v.string()),
  pausedAt: v.optional(v.number()),
  pk: v.string(),
  sk: v.string(),
  snoozedUntil: v.optional(v.number()),
  stoppedAt: v.optional(v.object({ at: v.number(), code: v.string() })),
});

type Item = v.InferOutput<typeof ItemSchema>;

/** The prefs item among a person's items, if they have one */
const prefsOf = (items: ReadonlyArray<Item>) =>
  items.find((item) => !parseListItemSk(item.sk));

/** One person's shelves for the show, from the items found under their key */
const shelvesFrom = (items: ReadonlyArray<Item>, now: number): LibraryOn => {
  const lists = new Set(
    items.flatMap((item) => parseListItemSk(item.sk)?.listId ?? []),
  );
  const stopped = isStopped(prefsOf(items));
  const snoozed =
    lists.has('IN_PROGRESS') && !stopped && isSnoozed(prefsOf(items), now);
  return {
    favourite: lists.has('FAVORITES'),
    finished: lists.has('WATCHED'),
    snoozed,
    stopped,
    upToDate: lists.has('UP_TO_DATE'),
    watching: lists.has('IN_PROGRESS') && !stopped && !snoozed,
    watchlist: lists.has('WATCHLIST'),
  };
};

type Named = SeriesCirclePerson & Readonly<{ prefs: Item | undefined }>;

/**
 * Each stop's season ("stopped after S1", "in S2") against the show's
 * seasons (its cached facts), read only when someone stopped it. A stop
 * from before Stopped has no place stored: its person's last watch gives
 * it (one summaries read each, rare). Left out when the place is unknown.
 */
const withStoppedSeasons = async (
  seriesId: number,
  people: ReadonlyArray<Named>,
): Promise<ReadonlyArray<SeriesCirclePerson>> => {
  const stopped = people.filter((person) => person.state === 'stopped');
  const unplaced = stopped.filter((person) => !person.prefs?.stoppedAt);
  const [facts, watched] = await Promise.all([
    stopped.length > 0 ? getSeriesFacts([seriesId]) : new Map(),
    Promise.all(
      unplaced.map(
        async (person) =>
          [
            person.id,
            (await readShowItems(person.id, [seriesId])).get(seriesId) ?? [],
          ] as const,
      ),
    ),
  ]);
  const seasons = facts.get(seriesId)?.seasons ?? [];
  const items = new Map(watched);
  return people.map(({ prefs, ...person }) => {
    if (person.state !== 'stopped') {
      return person;
    }
    const place = stoppedAtOf(prefs, lastWatchOf(items.get(person.id) ?? []));
    return place
      ? { ...person, stopped: stoppedSeason(place.code, seasons) }
      : person;
  });
};

/**
 * Your circle on one show: the people of the viewer's snapshot as stored
 * (closest taste match first, at most 20; built and refreshed only by the
 * hint's read, `GET /me/circle-ids`) who have it, each with their strongest
 * state. Always fresh: each person's five list items for the show and
 * its prefs (whether they stopped or snoozed it, and where), 120 keys at
 * most in two BatchGetItems side by side, and one of their user records
 * (the name they have now;
 * someone deleting their account drops out at once). Not the Lists table's
 * per-show index (gsi4): it has no range key, so its cost grows with the
 * show's popularity, not the viewer's circle.
 */
export const getSeriesCircle = async (
  viewerId: string,
  seriesId: number,
): Promise<SeriesCircle> => {
  // never built or refreshed here: the hint's read does both; without one
  // (a first visit, a follow) this view has no circle
  const snapshot = await peekCircleSnapshot(viewerId);
  if (!snapshot) {
    return { unavailable: true };
  }
  const now = Date.now();
  const people = snapshot.people.slice(0, CIRCLE_PEOPLE);
  if (people.length === 0) {
    return { people: [] };
  }

  const keys = people.flatMap(({ id }) => [
    ...LISTS.map((list) => ({
      pk: userPk(id),
      sk: listItemSk(list, seriesId),
    })),
    { pk: userPk(id), sk: prefSk(seriesId) },
  ]);
  const [items, users] = await Promise.all([
    batchGet(
      Resource.Lists.name,
      keys.map((key) => marshall(key)),
      {
        ExpressionAttributeNames: {
          '#paused': 'paused',
          '#pausedAt': 'pausedAt',
          '#pk': 'pk',
          '#sk': 'sk',
          '#snoozedUntil': 'snoozedUntil',
          '#stoppedAt': 'stoppedAt',
        },
        ProjectionExpression:
          '#pk, #sk, #paused, #pausedAt, #snoozedUntil, #stoppedAt',
      },
    ),
    batchGetUsers(
      people.map(({ id }) => id),
      { skipPendingDeletion: true },
    ),
  ]);

  const byPerson = new Map<string, Item[]>();
  for (const raw of items) {
    const parsed = v.safeParse(ItemSchema, unmarshall(raw));
    if (parsed.success) {
      const item = parsed.output;
      byPerson.set(item.pk, [...(byPerson.get(item.pk) ?? []), item]);
    }
  }
  const named = people.flatMap((person): Named[] => {
    const user = users[person.id];
    const own = byPerson.get(userPk(person.id)) ?? [];
    const state = circleStateOf(shelvesFrom(own, now));
    return user && state
      ? [{ ...person, prefs: prefsOf(own), state, username: user.username }]
      : [];
  });
  return { people: [...(await withStoppedSeasons(seriesId, named))] };
};
