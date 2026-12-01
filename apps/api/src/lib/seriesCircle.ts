import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import type { SeriesCircle } from '@tvseri.es/schemas';
import { circleStateOf } from '@tvseri.es/utils';
import { Resource } from 'sst';

import { readCircleSnapshot } from '@/lib/circleSnapshot';
import { batchGet } from '@/lib/db/batch';
import {
  listItemSk,
  parseListItemSk,
  prefSk,
  userPk,
} from '@/lib/db/list/keys';

/** The lists a state is read from; RESUMING_SOON is a subset of Finished */
const LISTS = ['FAVORITES', 'IN_PROGRESS', 'WATCHED', 'WATCHLIST'] as const;

type Found = {
  lists: Set<string>;
  hidden: boolean;
};

/**
 * Your circle on one show: the people of the viewer's snapshot (closest
 * taste match first, at most 20) who have it, each with their strongest
 * state. Always fresh: one BatchGetItem of each person's four list items
 * for the show and its prefs (whether they hid it from In progress), 100
 * keys at most. Not the Lists table's per-show index (gsi4): it has no range
 * key, so its cost grows with the show's popularity, not the viewer's
 * circle.
 */
export const getSeriesCircle = async (
  viewerId: string,
  seriesId: number,
): Promise<SeriesCircle> => {
  const { people } = await readCircleSnapshot(viewerId);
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
  const items = await batchGet(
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
  );

  const found = new Map<string, Found>();
  for (const raw of items) {
    const item = unmarshall(raw) as { pk: string; sk: string; paused?: string };
    const entry = found.get(item.pk) ?? { hidden: false, lists: new Set() };
    const listItem = parseListItemSk(item.sk);
    if (listItem) {
      entry.lists.add(listItem.listId);
    } else {
      entry.hidden = item.paused === 'hide';
    }
    found.set(item.pk, entry);
  }

  return {
    people: people.flatMap((person) => {
      const entry = found.get(userPk(person.id));
      if (!entry) {
        return [];
      }
      // the dates only say on or off: the state reads no more
      const on = (list: string) => (entry.lists.has(list) ? 0 : null);
      const activeAt = on('IN_PROGRESS');
      const state = circleStateOf({
        activeAt,
        favouriteAt: on('FAVORITES'),
        finishedAt: on('WATCHED'),
        hiddenAt: activeAt !== null && entry.hidden ? 0 : null,
        watchlistAt: on('WATCHLIST'),
      });
      return state ? [{ ...person, state }] : [];
    }),
  };
};
