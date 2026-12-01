'use client';

import { Fragment, type ReactNode, useState } from 'react';

type Item = Readonly<{
  /** A divider: drawn only with an item before it and one after it */
  between?: true;
  id: string;
  node: ReactNode;
}>;

/**
 * Draws its items in the order it was first given, for as long as the
 * viewer stays on the page: the server orders the cards by state on each
 * render, and a refresh (a sync landing, a Disconnect) must not move a card
 * under the viewer. The next visit takes the new order. An item it hadn't
 * seen goes last; a divider keeps its first place too, and is left out at
 * either end.
 */
export default function StableOrder({
  items,
}: Readonly<{ items: ReadonlyArray<Item> }>) {
  const [first] = useState(() => items.map(({ id }) => id));
  const byId = new Map(items.map((item) => [item.id, item]));
  const order = [
    ...first.filter((id) => byId.has(id)),
    ...items.map(({ id }) => id).filter((id) => !first.includes(id)),
  ];
  const last = order.length - 1;
  return order.map((id, index) => {
    const item = byId.get(id);
    const atEdge = index === 0 || index === last;
    return item?.between && atEdge ? null : (
      <Fragment key={id}>{item?.node}</Fragment>
    );
  });
}
