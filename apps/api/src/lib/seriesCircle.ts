import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import type { LibraryOn, SeriesCircle } from '@tvseri.es/schemas';
import { circleStateOf } from '@tvseri.es/utils';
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

/** The lists a state is read from; RESUMING_SOON is a subset of Finished */
const LISTS = ['FAVORITES', 'IN_PROGRESS', 'WATCHED', 'WATCHLIST'] as const;

const ItemSchema = v.object({
  paused: v.optional(v.string()),
  pk: v.string(),
  sk: v.string(),
});

type Item = v.InferOutput<typeof ItemSchema>;

/** One person's shelves for the show, from the items found under their key */
const shelvesFrom = (items: ReadonlyArray<Item>): Omit<LibraryOn, 'hidden'> => {
  const lists = new Set(
    items.flatMap((item) => parseListItemSk(item.sk)?.listId ?? []),
  );
  const hidden = items.some(
    (item) => !parseListItemSk(item.sk) && item.paused === 'hide',
  );
  return {
    favourite: lists.has('FAVORITES'),
    finished: lists.has('WATCHED'),
    watching: lists.has('IN_PROGRESS') && !hidden,
    watchlist: lists.has('WATCHLIST'),
  };
};

/**
 * Your circle on one show: the people of the viewer's snapshot as stored
 * (closest taste match first, at most 20; built and refreshed only by the
 * hint's read, `GET /me/circle-ids`) who have it, each with their strongest
 * state. Always fresh: one BatchGetItem of each person's four list items
 * for the show and its prefs (whether they hid it from In progress), 100
 * keys at most, and one of their user records (the name they have now;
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
  // never past one BatchGetItem's 100 keys, whatever a stored copy holds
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
          '#pk': 'pk',
          '#sk': 'sk',
        },
        ProjectionExpression: '#pk, #sk, #paused',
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
  return {
    people: people.flatMap((person) => {
      const user = users[person.id];
      const state = circleStateOf(
        shelvesFrom(byPerson.get(userPk(person.id)) ?? []),
      );
      return user && state
        ? [{ ...person, state, username: user.username }]
        : [];
    }),
  };
};
