import type { ReactNode } from 'react';
import { SWAP_ARRIVE } from '@/components/motion/swap';
import cn from '@/lib/cn';
import {
  APP_ROW_CLASS,
  APP_ROW_NAME_CLASS,
  APP_ROW_TEXT_CLASS,
  APP_ROW_TRAIL_CLASS,
} from './layout';

/** The live row rises into the ghost's box as its hole streams in */
const ARRIVING = cn(APP_ROW_CLASS, SWAP_ARRIVE);

/**
 * One app's row in its group's list: tile, name over its status line, the
 * right side (`trail`: facts or the next step), then the toggle. The row is
 * the toggle's to press (`APP_TOGGLE_REACH_CLASS`): anything interactive
 * in `trail` needs its own `relative` to sit above that.
 *
 * The live row rises into place when it replaces its ghost (`SWAP_ARRIVE`);
 * the ghost passes `arrive={false}` and stays still.
 */
export default function AppRow({
  arrive = true,
  children,
  name,
  status,
  tile,
  trail = null,
}: Readonly<{
  /** Rise into place on insertion: the live row, never its ghost */
  arrive?: boolean;
  /** The toggle */
  children: ReactNode;
  name: string;
  status: ReactNode;
  tile: ReactNode;
  trail?: ReactNode;
}>) {
  return (
    <div className={arrive ? ARRIVING : APP_ROW_CLASS}>
      {tile}
      <span className={APP_ROW_TEXT_CLASS}>
        <b className={APP_ROW_NAME_CLASS}>{name}</b>
        {status}
      </span>
      <span className={APP_ROW_TRAIL_CLASS}>
        {trail}
        {children}
      </span>
    </div>
  );
}
