import type { WatchProvider } from '@tvseri.es/schemas';
import { type ReactNode, useId } from 'react';

import ExitGrid from '@/components/motion/ExitGrid';
import { HIT_Y } from '@/components/ui/button/hitArea';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import ExpandButton, {
  type ExpandLayout,
} from '@/components/ui/fold/ExpandButton';
import Dot from '@/components/ui/lane/Dot';
import cn from '@/lib/cn';
import type { Rest } from '@/lib/watchProviders/popular';

import PickGrid from './PickGrid';
import ServiceFilter from './ServiceFilter';
import ServiceTile from './ServiceTile';

/** The card's box, header and tile grid: the placeholder takes the same */
export const POPULAR_CARD_CLASS = cn(
  'flex flex-col gap-6',
  CARD_SURFACE,
  CARD_PAD,
);
export const POPULAR_HEAD_CLASS = '-mb-2 flex flex-wrap items-center gap-3';
/** The dot and the title stay together; the title wraps before it leaves its dot */
export const POPULAR_TITLE_CLASS = 'flex min-w-0 items-center gap-3';
export const POPULAR_FILTER_CLASS =
  'ml-auto h-10 w-70 gap-2.5 rounded-full px-4 text-white/60 max-md:w-full';
export const POPULAR_GRID_CLASS =
  'grid grid-cols-3 gap-2.5 md:grid-cols-[repeat(7,minmax(0,1fr))] md:gap-3';
/** Folded on phones only: the tiles past the first 7 (`VISIBLE_RESTING`) hide there */
const PHONE_FOLDED = 'max-md:[&>:nth-child(n+8)]:hidden';
/**
 * Folded everywhere (capped at 7): while an added tile leaves, the next one
 * waits behind it, so the row never grows an eighth cell for the exit, then
 * rises into the place it leaves (`ExitGrid`)
 */
const FOLDED = '[&>:nth-child(n+8)]:hidden';
/** "Show all 16" / "Show fewer": the fold control every Show all uses (`FoldLabel`, the chevron turns) */
export const POPULAR_MORE_CLASS = cn(
  HIT_Y[8],
  'relative -mt-2 flex cursor-pointer select-none items-center gap-1 self-start text-body-sm font-medium whitespace-nowrap text-white/80 transition-[color,scale] duration-150 hover:text-white active:scale-96',
);
const POPULAR_MORE: ExpandLayout = {
  button: POPULAR_MORE_CLASS,
  chevron: 13,
};

const NO_MATCH = (
  <p className="rounded-14 bg-white/3 p-[18px] text-meta text-white/60">
    No service matches. Try fewer letters.
  </p>
);

/**
 * The welcome's card is its step's one section: more air, a level-2 title
 * at the step's weight, the count beside the filter, its fold centred
 */
const PICK_CARD_CLASS = cn(POPULAR_CARD_CLASS, 'gap-7 md:p-7');
const PICK_TITLE_CLASS =
  'min-w-0 break-words text-body font-semibold text-white';
const PICK_TOOLS_CLASS =
  'ml-auto flex items-center gap-3 max-md:w-full max-md:flex-wrap';
const PICK_MORE: ExpandLayout = {
  button: cn(POPULAR_MORE_CLASS, 'self-center pt-1'),
  chevron: 13,
};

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
  const Title = pick ? 'h2' : 'h3';
  const titleClass = pick ? PICK_TITLE_CLASS : 'text-body';
  // nothing to filter: no filter
  const filter =
    rest.filtering || rest.total > 0 ? (
      <ServiceFilter
        className={cn(POPULAR_FILTER_CLASS, pick && 'ml-0')}
        onQuery={onQuery}
        query={query}
      />
    ) : null;
  // In a column with the region line, whose gap spaces them
  const headClass = cn(POPULAR_HEAD_CLASS, children !== undefined && 'mb-0');
  const head = (
    <div className={headClass}>
      <span className={POPULAR_TITLE_CLASS}>
        <Dot colour="bg-white/35" />
        <Title className={titleClass} id={titleId}>
          {label}
        </Title>
      </span>
      {pick ? (
        <div className={PICK_TOOLS_CLASS}>
          <span
            aria-live="polite"
            className="text-meta text-white/60 tabular-nums"
          >
            {pick.count}
          </span>
          {filter}
        </div>
      ) : (
        filter
      )}
    </div>
  );
  const addGrid = cn(
    POPULAR_GRID_CLASS,
    rest.phoneFolded && PHONE_FOLDED,
    capped && FOLDED,
  );
  const grid = pick ? (
    rest.tiles.length === 0 ? (
      NO_MATCH
    ) : (
      <PickGrid
        className={POPULAR_GRID_CLASS}
        folded={capped}
        onToggle={onToggle}
        picked={pick.picked}
        slotClass={pick.slotClass}
        tiles={rest.tiles}
      />
    )
  ) : (
    <ExitGrid
      className={addGrid}
      empty={NO_MATCH}
      items={rest.tiles}
      keyOf={providerKey}
      onLeave={onToggle}
      renderItem={renderTile}
    />
  );
  // The welcome's rows already fit its viewport: it folds by the desktop
  // rule alone
  const folds = pick ? rest.fold === 'all' : rest.fold !== 'none';
  const phoneOnly = rest.fold === 'phone' ? 'md:hidden' : undefined;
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
          className={pick ? undefined : phoneOnly}
          label={moreLabel}
          layout={pick ? PICK_MORE : POPULAR_MORE}
          onClick={onToggleAll}
          open={showAll}
        />
      ) : null}
    </section>
  );
}
