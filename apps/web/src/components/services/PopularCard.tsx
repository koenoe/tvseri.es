import type { WatchProvider } from '@tvseri.es/schemas';
import { type ReactNode, useId } from 'react';

import ExitGrid from '@/components/motion/ExitGrid';
import ExpandButton, {
  type ExpandLayout,
} from '@/components/ui/fold/ExpandButton';
import cn from '@/lib/cn';
import type { Rest } from '@/lib/watchProviders/popular';

import PickGrid from './PickGrid';
import PopularHead from './PopularHead';
import {
  PICK_GRID_CLASS,
  POPULAR_CARD_CLASS,
  POPULAR_GRID_CLASS,
  POPULAR_MORE_CLASS,
} from './popularStyles';
import ServiceTile from './ServiceTile';

/** Folded on phones only: the tiles past the first 7 (`VISIBLE_RESTING`) hide there */
const PHONE_FOLDED = 'max-md:[&>:nth-child(n+8)]:hidden';
/**
 * Folded everywhere (capped at 7): while an added tile leaves, the next one
 * waits behind it, so the row never grows an eighth cell for the exit, then
 * rises into the place it leaves (`ExitGrid`)
 */
const FOLDED = '[&>:nth-child(n+8)]:hidden';
const POPULAR_MORE: ExpandLayout = {
  button: POPULAR_MORE_CLASS,
  chevron: 13,
};
/** The welcome's card is its step's one section: more air, its fold centred */
const PICK_CARD_CLASS = cn(POPULAR_CARD_CLASS, 'gap-7 md:p-7');
const PICK_MORE: ExpandLayout = {
  button: cn(POPULAR_MORE_CLASS, 'self-center pt-1'),
  chevron: 13,
};

const NO_MATCH = (
  <p className="rounded-14 bg-white/3 p-[18px] text-meta text-white/60">
    No service matches. Try fewer letters.
  </p>
);

const providerKey = (provider: WatchProvider) => provider.id;
const renderTile = (
  provider: WatchProvider,
  add: (provider: WatchProvider) => void,
) => <ServiceTile onToggle={add} provider={provider} />;

/** The welcome's picker: tiles toggle in place rather than leave */
type Pick = Readonly<{
  /** "2 picked", "None picked" */
  count: string;
  picked: ReadonlySet<number>;
  /** A folded tile's viewport slot (`viewportFit`) */
  slotClass: (index: number) => string;
}>;

/**
 * "Popular in …": Settings adds a service with a tap and it leaves the grid
 * as a Library tile leaves its shelf (`ExitGrid`); with `pick` (the welcome)
 * a tap toggles the tile in place. `children` sits under the title (the
 * welcome's region line); `placeholder` stands in for the grid while a
 * region loads or when its services didn't.
 */
export default function PopularCard({
  children,
  label,
  onQuery,
  onToggle,
  onToggleAll,
  pick,
  placeholder,
  query,
  rest,
  showAll,
}: Readonly<{
  children?: ReactNode;
  label: string;
  onQuery: (query: string) => void;
  onToggle: (provider: WatchProvider) => void;
  onToggleAll: () => void;
  pick?: Pick;
  placeholder?: ReactNode;
  query: string;
  rest: Rest;
  showAll: boolean;
}>) {
  const titleId = useId();
  const capped = rest.fold === 'all' && !showAll;
  const head = (
    <PopularHead
      count={pick?.count}
      filterable={rest.filtering || rest.total > 0}
      inColumn={children !== undefined}
      label={label}
      onQuery={onQuery}
      query={query}
      titleId={titleId}
    />
  );
  const addGrid = cn(
    POPULAR_GRID_CLASS,
    rest.phoneFolded && PHONE_FOLDED,
    capped && FOLDED,
  );
  const grid = !pick ? (
    <ExitGrid
      className={addGrid}
      empty={NO_MATCH}
      items={rest.tiles}
      keyOf={providerKey}
      onLeave={onToggle}
      renderItem={renderTile}
    />
  ) : rest.tiles.length === 0 ? (
    NO_MATCH
  ) : (
    <PickGrid
      className={PICK_GRID_CLASS}
      folded={capped}
      onToggle={onToggle}
      picked={pick.picked}
      slotClass={pick.slotClass}
      tiles={rest.tiles}
    />
  );
  // The welcome's rows already fit its viewport: it folds by the desktop
  // rule alone
  const folds = pick ? rest.fold === 'all' : rest.fold !== 'none';
  const phoneOnly = !pick && rest.fold === 'phone' ? 'md:hidden' : undefined;
  const moreLabel = `Show all ${rest.total}`;
  return (
    <section
      aria-labelledby={titleId}
      className={pick ? PICK_CARD_CLASS : POPULAR_CARD_CLASS}
    >
      {children === undefined ? (
        head
      ) : (
        <div className="flex flex-col gap-3.5">
          {head}
          {children}
        </div>
      )}
      {placeholder ?? grid}
      {folds && !placeholder ? (
        <ExpandButton
          className={phoneOnly}
          label={moreLabel}
          layout={pick ? PICK_MORE : POPULAR_MORE}
          onClick={onToggleAll}
          open={showAll}
        />
      ) : null}
    </section>
  );
}
