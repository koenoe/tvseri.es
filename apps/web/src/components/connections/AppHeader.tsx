import type { ReactNode } from 'react';
import { SWAP_ARRIVE } from '@/components/motion/swap';
import cn from '@/lib/cn';

const ROW =
  'relative grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 p-6 md:flex md:gap-4';

/** The live header rises into the ghost's box as its card streams in */
const ARRIVING = cn(ROW, SWAP_ARRIVE);

/**
 * The card's header row: tile, name and status, the state pill, toggle.
 * The pill comes and goes with the state (only Connected and Unavailable
 * have one), so it never takes a row of its own: from `md` it sits in the
 * header's row, and on a phone in the toggle's row (there anyway), with the
 * name and status the card's full width above. A card streaming in with a
 * pill is as tall as its placeholder without one.
 *
 * The row is the toggle's to press (`APP_TOGGLE_REACH_CLASS`): anything
 * interactive added here needs its own `relative` to sit above that.
 *
 * The live card's header rises into place when it replaces its ghost
 * (`SWAP_ARRIVE`); the ghost passes `arrive={false}` and stays still.
 */
export default function AppHeader({
  arrive = true,
  children,
  name,
  pills,
  status,
  tile,
}: Readonly<{
  /** Rise into place on insertion: the live card, never its ghost */
  arrive?: boolean;
  /** The toggle */
  children: ReactNode;
  /** The app's name; a ghost line where it isn't known yet */
  name: ReactNode;
  pills: ReactNode;
  status: ReactNode;
  tile: ReactNode;
}>) {
  return (
    <div className={arrive ? ARRIVING : ROW}>
      {tile}
      <span className="flex min-w-0 flex-col gap-2 max-md:col-span-2">
        <b className="text-title-3">{name}</b>
        {status}
      </span>
      <span className="flex flex-wrap items-center gap-1.5 max-md:col-span-2 max-md:row-start-2 md:ml-auto">
        {pills}
      </span>
      {children}
    </div>
  );
}
