'use client';

import { Fragment, type ReactNode, useState } from 'react';

/**
 * Draws its items in the order it was first given, for as long as the
 * viewer stays on the page: the server orders the cards by state on each
 * render, and a refresh (a sync landing, a Disconnect) must not move a card
 * under the viewer. The next visit takes the new order. An item it hadn't
 * seen goes last.
 */
export default function StableOrder({
  items,
}: Readonly<{
  items: ReadonlyArray<Readonly<{ id: string; node: ReactNode }>>;
}>) {
  const [first] = useState(() => items.map(({ id }) => id));
  const byId = new Map(items.map((item) => [item.id, item.node]));
  const order = [
    ...first.filter((id) => byId.has(id)),
    ...items.map(({ id }) => id).filter((id) => !first.includes(id)),
  ];
  return order.map((id) => <Fragment key={id}>{byId.get(id)}</Fragment>);
}
