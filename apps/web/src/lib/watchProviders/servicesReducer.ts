import type { WatchProvider } from '@tvseri.es/schemas';

import { holdsService } from './sameService';

export type ToggleAction = Readonly<{
  provider: WatchProvider;
  type: 'add' | 'remove';
}>;

export type WatchProviderAction =
  | ToggleAction
  /** A drag or the Move menu: the services in this order (by id) */
  | Readonly<{ order: ReadonlyArray<number>; type: 'reorder' }>;

/**
 * The viewer's selected services, in their order (the first one wins Where
 * to watch): add at the end (never twice), remove every entry of the same
 * service (`holdsService`: another region's id too), reorder by ids.
 */
export function servicesReducer(
  state: ReadonlyArray<WatchProvider>,
  action: WatchProviderAction,
): ReadonlyArray<WatchProvider> {
  if (action.type === 'reorder') {
    return reorder(state, action.order);
  }
  const { provider } = action;
  const has = holdsService(state)(provider);
  if (action.type === 'add') {
    return has ? state : [...state, provider];
  }
  if (!has) {
    return state;
  }
  const same = holdsService([provider]);
  return state.filter((p) => !same(p));
}

/**
 * `state` in the order of `order`; a service it doesn't name (added while
 * the drag ran) keeps its place after them. The same order: `state` itself.
 */
function reorder(
  state: ReadonlyArray<WatchProvider>,
  order: ReadonlyArray<number>,
): ReadonlyArray<WatchProvider> {
  const rank = new Map(order.map((id, index) => [id, index]));
  const next = [...state].sort(
    (a, b) =>
      (rank.get(a.id) ?? Number.POSITIVE_INFINITY) -
      (rank.get(b.id) ?? Number.POSITIVE_INFINITY),
  );
  return next.every((p, index) => p === state[index]) ? state : next;
}

/** The ids of `list` with the one at `from` moved to `to` (the Move menu) */
export function movedOrder(
  list: ReadonlyArray<Pick<WatchProvider, 'id'>>,
  from: number,
  to: number,
): ReadonlyArray<number> {
  const ids = list.map((p) => p.id);
  const [id] = ids.splice(from, 1);
  if (id !== undefined) {
    ids.splice(to, 0, id);
  }
  return ids;
}

export function toggleAction(
  state: ReadonlyArray<WatchProvider>,
  provider: WatchProvider,
): ToggleAction {
  return {
    provider,
    type: holdsService(state)(provider) ? 'remove' : 'add',
  };
}
