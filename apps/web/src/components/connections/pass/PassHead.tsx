import type { ReactNode } from 'react';

import ExpandChevron from '@/components/ui/icon/ExpandChevron';
import cn from '@/lib/cn';
import { takeOwedFocus } from '../appToggleId';

/** The head's button opens the pass's page in place, under the wallet */
export type PassToggle = Readonly<{
  /** Down where the page opens under it; none on a head behind */
  chevron: boolean;
  /** The page's id */
  controls: string;
  expanded: boolean;
  /** Where focus goes when the pass's own content leaves (`appToggleId`) */
  id: string;
  onToggle: () => void;
}>;

/**
 * The pass's head, 96 tall: the tile, the name, one thing in the right
 * slot, the chevron, and the status line across under them. The whole head
 * is the button (its `::after` covers it); the slot's own button (Connect
 * again) sits above it, a sibling, never inside.
 */
export default function PassHead({
  alone = false,
  name,
  slot = null,
  status,
  tile,
  toggle = null,
}: Readonly<{
  /** Nothing under the head: 26 below it, so the pass is 122 */
  alone?: boolean;
  name: string;
  slot?: ReactNode;
  status: ReactNode;
  tile: ReactNode;
  /** Null where the pass opens nothing (the welcome) */
  toggle?: PassToggle | null;
}>) {
  const classes = cn(
    'relative grid h-24 grid-cols-[44px_minmax(0,1fr)_auto_auto] grid-rows-[44px_24px] gap-x-3 gap-y-1.5 px-4 pt-4',
    alone && 'mb-6.5',
  );
  const label = (
    <span className="block truncate text-title-3 text-white">{name}</span>
  );
  return (
    <div className={classes}>
      <span className="row-start-1 flex">{tile}</span>
      {toggle ? (
        <button
          aria-controls={toggle.chevron ? toggle.controls : undefined}
          aria-expanded={toggle.chevron ? toggle.expanded : undefined}
          className="row-start-1 min-w-0 self-center text-left after:absolute after:inset-0 after:rounded-t-[22px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-white"
          id={toggle.id}
          onClick={toggle.onToggle}
          // A link landing from a row draws this head anew: focus owed to
          // it comes here
          ref={takeOwedFocus}
          type="button"
        >
          {label}
        </button>
      ) : (
        <h3 className="row-start-1 min-w-0 self-center">{label}</h3>
      )}
      {slot ? (
        <span className="relative row-start-1 ml-2 flex items-center self-center">
          {slot}
        </span>
      ) : (
        <span />
      )}
      {toggle?.chevron ? (
        <ExpandChevron
          // contrast-exempt: a decorative chevron; the button names it
          className="pointer-events-none row-start-1 ml-1 self-center text-white/40"
          open={toggle.expanded}
          size={14}
        />
      ) : (
        <span />
      )}
      {status}
    </div>
  );
}
