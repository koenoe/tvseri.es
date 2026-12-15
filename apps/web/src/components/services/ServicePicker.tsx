'use client';

import type { WatchProvider } from '@tvseri.es/schemas';
import {
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  useState,
} from 'react';

import { HIT_ALL } from '@/components/ui/button/hitArea';
import InputShell, { INPUT_CLASS } from '@/components/ui/field/InputShell';
import ExpandButton, {
  type ExpandLayout,
} from '@/components/ui/fold/ExpandButton';
import { closeGlyph, searchGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import Dot from '@/components/ui/lane/Dot';
import cn from '@/lib/cn';

import {
  POPULAR_CARD_CLASS,
  POPULAR_FILTER_CLASS,
  POPULAR_GRID_CLASS,
  POPULAR_HEAD_CLASS,
  POPULAR_MORE_CLASS,
  POPULAR_TITLE_CLASS,
} from './PopularCard';
import ServiceTile from './ServiceTile';

/** Two desktop rows before Show all (more when more are picked) */
const RESTING = 14;

// Welcome centers the expand link under the picker grid (Settings keeps it left-aligned).
const MORE: ExpandLayout = {
  button: cn(POPULAR_MORE_CLASS, 'self-center pt-1'),
  chevron: 13,
};
// Extra breathing room inside the Welcome card compared to Settings' denser PopularCard.
const WELCOME_PICKER_CARD_CLASS = cn(POPULAR_CARD_CLASS, 'gap-7 md:p-7');
const CLEAR_BUTTON = cn(
  HIT_ALL[8],
  'relative flex size-7 shrink-0 cursor-pointer select-none items-center justify-center rounded-full text-white/60 transition-[background-color,color,scale] duration-150 hover:bg-white/10 hover:text-white active:scale-96',
);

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
  loading = false,
  loadingGrid,
  maxRestingCount,
  onToggle,
  picked,
  providers,
  restingCount = RESTING,
  slotClass,
  title,
}: Readonly<{
  children?: ReactNode;
  /** "2 picked", "None picked" */
  count: string;
  /** Shown instead of the grid when the region's services didn't load */
  empty?: ReactNode;
  /** True while a newly chosen region's providers are loading */
  loading?: boolean;
  /** Pulsing ghost grid shown in place of stale tiles while `loading` is true */
  loadingGrid?: ReactNode;
  /** Upper bound rendered in the DOM while CSS `slotClass` folds rows before hydration */
  maxRestingCount?: number;
  onToggle: (provider: WatchProvider) => void;
  picked: ReadonlySet<number>;
  providers: ReadonlyArray<WatchProvider>;
  /** Initial collapsed tile cap (defaults to 14; Welcome adapts to viewport height) */
  restingCount?: number;
  /** Pure-CSS per-slot visibility class matching the static skeleton on frame 0 */
  slotClass?: (index: number) => string;
  title: string;
}>) {
  const [order, setOrder] = useState(() => ({
    list: pickedFirst(providers, picked),
    providers,
  }));
  const [query, setQuery] = useState('');
  if (order.providers !== providers) {
    setOrder({ list: pickedFirst(providers, picked), providers });
    setQuery('');
  }
  const [showAll, setShowAll] = useState(false);
  const needle = query.trim().toLowerCase();
  const matches = needle
    ? order.list.filter((provider) =>
        provider.name.toLowerCase().includes(needle),
      )
    : order.list;
  const resting = Math.max(restingCount, picked.size);
  const folded = !needle && matches.length > resting + 3 && !showAll;
  const renderedLimit = slotClass
    ? Math.max(maxRestingCount ?? resting, picked.size)
    : resting;
  const shown = folded ? matches.slice(0, renderedLimit) : matches;
  const toggleAll = () => setShowAll((value) => !value);
  const onQuery = (event: ChangeEvent<HTMLInputElement>) =>
    setQuery(event.target.value);
  const onQueryKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && query) {
      event.preventDefault();
      setQuery('');
    }
  };
  const clearQuery = () => setQuery('');
  const moreLabel = `Show all ${order.list.length}`;
  const heading = needle ? `Matching “${query.trim()}”` : title;
  return (
    <section
      aria-labelledby="welcome-services"
      className={WELCOME_PICKER_CARD_CLASS}
    >
      <div className="flex flex-col gap-3.5">
        <div className={cn(POPULAR_HEAD_CLASS, 'mb-0 justify-between')}>
          <span className={POPULAR_TITLE_CLASS}>
            <Dot colour="bg-white/35" />
            <h2
              className="min-w-0 break-words text-body font-semibold text-white"
              id="welcome-services"
            >
              {heading}
            </h2>
          </span>
          <div className="ml-auto flex items-center gap-3 max-md:w-full max-md:flex-wrap">
            <span
              aria-live="polite"
              className="text-meta text-white/60 tabular-nums"
            >
              {count}
            </span>
            {order.list.length > 0 ? (
              <InputShell className={cn(POPULAR_FILTER_CLASS, 'ml-0')}>
                <Icon
                  className="shrink-0 text-white/60"
                  glyph={searchGlyph}
                  size={16}
                />
                <input
                  aria-label="Filter services"
                  autoComplete="off"
                  className={INPUT_CLASS}
                  enterKeyHint="search"
                  inputMode="search"
                  onChange={onQuery}
                  onKeyDown={onQueryKeyDown}
                  placeholder="Filter services"
                  type="text"
                  value={query}
                />
                {query ? (
                  <button
                    aria-label="Clear filter"
                    className={CLEAR_BUTTON}
                    onClick={clearQuery}
                    type="button"
                  >
                    <Icon glyph={closeGlyph} size={14} />
                  </button>
                ) : null}
              </InputShell>
            ) : null}
          </div>
        </div>
        {children}
      </div>
      {loading && loadingGrid ? (
        loadingGrid
      ) : order.list.length === 0 && empty ? (
        empty
      ) : matches.length === 0 ? (
        <p className="rounded-14 bg-white/3 p-[18px] text-meta text-white/60">
          No service matches. Try fewer letters.
        </p>
      ) : (
        <div className={POPULAR_GRID_CLASS}>
          {shown.map((provider, index) => {
            const tileClass =
              folded && slotClass && index >= picked.size
                ? slotClass(index)
                : undefined;
            return (
              <ServiceTile
                className={tileClass}
                key={provider.id}
                onToggle={onToggle}
                pressed={picked.has(provider.id)}
                provider={provider}
              />
            );
          })}
        </div>
      )}
      {!loading && !needle && order.list.length > resting + 3 ? (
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
