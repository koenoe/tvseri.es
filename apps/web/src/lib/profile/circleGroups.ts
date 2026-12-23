import type { CirclePeople, CircleRow } from '@tvseri.es/schemas';

import { CIRCLE_COPY } from './circleCopy';

export type CircleGroup = Readonly<{
  id: 'both' | 'followers' | 'following';
  rows: ReadonlyArray<CircleRow>;
  title: string;
}>;

/**
 * Your own Circle's sections, each person in one: the API's two lists share
 * whoever you follow back, and drawn as they are they repeat those rows.
 * Each group keeps its list's order; one with nobody in it is left out.
 */
export function circleGroups({
  followers,
  following,
}: Pick<CirclePeople, 'followers' | 'following'>): ReadonlyArray<CircleGroup> {
  const groups: ReadonlyArray<CircleGroup> = [
    {
      id: 'both',
      rows: following.filter((row) => row.followsYou),
      title: CIRCLE_COPY.both,
    },
    {
      id: 'following',
      rows: following.filter((row) => !row.followsYou),
      title: CIRCLE_COPY.following,
    },
    {
      id: 'followers',
      rows: followers.filter((row) => !row.following),
      title: CIRCLE_COPY.followsYou,
    },
  ];
  return groups.filter((group) => group.rows.length > 0);
}
