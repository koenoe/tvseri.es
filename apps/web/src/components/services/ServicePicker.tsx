'use client';

import type { WatchProvider } from '@tvseri.es/schemas';
import { type ReactNode, useState } from 'react';

import ExpandButton, {
  type ExpandLayout,
} from '@/components/ui/fold/ExpandButton';
import Dot from '@/components/ui/lane/Dot';
import cn from '@/lib/cn';

import {
  POPULAR_CARD_CLASS,
  POPULAR_GRID_CLASS,
  POPULAR_HEAD_CLASS,
  POPULAR_MORE_CLASS,
  POPULAR_TITLE_CLASS,
} from './PopularCard';
import ServiceTile from './ServiceTile';

/** Two desktop rows before Show all (more when more are picked) */
const RESTING = 14;

const MORE: ExpandLayout = { button: POPULAR_MORE_CLASS, chevron: 13 };

/** Picked first, in the region's order: only when the picker opens */
const pickedFirst = (
  providers: ReadonlyArray<WatchProvider>,
  picked: ReadonlySet<number>,
) => [
  ...providers.filter((provider) => picked.has(provider.id)),
  ...providers.filter((provider) => !picked.has(provider.id)),
];

/**
 * Settings' Popular card as one grid that picks in place (the welcome): a
 * tap toggles its tile (`ServiceTile`'s `pressed`), the count sits in a
 * fixed spot, and the order holds while picking, so nothing grows or moves;
 * the picked ones lead only when the picker opens again (a new region
 * included). `children` sits under the title (the region line).
 */
export default function ServicePicker({
  children,
  count,
  empty,
  onToggle,
  picked,
  providers,
  title,
}: Readonly<{
  children?: ReactNode;
  /** "2 picked", "None picked" */
  count: string;
  /** Shown instead of the grid when the region's services didn't load */
  empty?: ReactNode;
  onToggle: (provider: WatchProvider) => void;
  picked: ReadonlySet<number>;
  providers: ReadonlyArray<WatchProvider>;
  title: string;
}>) {
  const [order, setOrder] = useState(() => ({
    list: pickedFirst(providers, picked),
    providers,
  }));
  if (order.providers !== providers) {
    setOrder({ list: pickedFirst(providers, picked), providers });
  }
  const [showAll, setShowAll] = useState(false);
  const resting = Math.max(RESTING, picked.size);
  const folded = order.list.length > resting + 3 && !showAll;
  const shown = folded ? order.list.slice(0, resting) : order.list;
  const toggleAll = () => setShowAll((value) => !value);
  const moreLabel = `Show all ${order.list.length}`;
  return (
    <section aria-labelledby="welcome-services" className={POPULAR_CARD_CLASS}>
      <div className="-mb-2 flex flex-col gap-2">
        <div className={cn(POPULAR_HEAD_CLASS, 'mb-0 justify-between')}>
          <span className={POPULAR_TITLE_CLASS}>
            <Dot colour="bg-white/35" />
            <h2
              className="text-body font-semibold text-white"
              id="welcome-services"
            >
              {title}
            </h2>
          </span>
          <span
            aria-live="polite"
            className="text-meta text-white/60 tabular-nums"
          >
            {count}
          </span>
        </div>
        {children}
      </div>
      {order.list.length === 0 && empty ? (
        empty
      ) : (
        <div className={POPULAR_GRID_CLASS}>
          {shown.map((provider) => (
            <ServiceTile
              key={provider.id}
              onToggle={onToggle}
              pressed={picked.has(provider.id)}
              provider={provider}
            />
          ))}
        </div>
      )}
      {order.list.length > resting + 3 ? (
        <ExpandButton
          label={moreLabel}
          layout={MORE}
          onClick={toggleAll}
          open={showAll}
        />
      ) : null}
    </section>
  );
}
