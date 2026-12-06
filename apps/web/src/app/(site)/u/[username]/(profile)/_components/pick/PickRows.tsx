'use client';

import { formatGrouped } from '@tvseri.es/utils';
import Link from 'next/link';
import { type MouseEvent, type ReactNode, useCallback, useRef } from 'react';

import { usePillGlide } from '@/components/motion/usePillGlide';
import cn from '@/lib/cn';

/**
 * A row: Jump to's month row with a leading icon (34px in a sidebar, the
 * sheet's 44px touch rows below `lg`)
 */
const ROW =
  'relative flex h-[34px] items-center gap-2.5 rounded-8 px-3 text-meta text-white/80 transition-colors hover:bg-white/6 max-lg:h-11 max-lg:text-body';
/** The picked row: white, as Jump to's month */
const ROW_ON = 'font-semibold text-ink hover:bg-transparent';

export type PickOption = Readonly<{
  /** The option's id ('' for the one that picks nothing) */
  key: string;
  count: number;
  /** Its URL: Back, a reload and a shared link keep the pick */
  href: string;
  icon: ReactNode;
  label: string;
  /** What the link reads out: `Plex, 402 episodes` */
  name: string;
}>;

type Pick = (event: MouseEvent<HTMLAnchorElement>, key: string) => void;

function Row({
  on,
  onPick,
  option,
}: Readonly<{ on: boolean; onPick: Pick; option: PickOption }>) {
  const press = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => onPick(event, option.key),
    [onPick, option.key],
  );
  const classes = cn(ROW, on && ROW_ON);
  const countClasses = cn(
    'relative ml-auto tabular-nums max-lg:text-body-sm',
    on ? 'font-normal text-[rgb(23_23_23/0.6)]' : 'text-white/60',
  );
  return (
    <li>
      <Link
        aria-current={on ? 'true' : undefined}
        aria-label={option.name}
        className={classes}
        href={option.href}
        onClick={press}
      >
        {on ? (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-8 bg-white"
            data-pill=""
          />
        ) : null}
        <span className="relative flex">{option.icon}</span>
        <span className="relative truncate">{option.label}</span>
        <span className={countClasses}>{formatGrouped(option.count)}</span>
      </Link>
    </li>
  );
}

/**
 * A pick's rows (History's Came from, Watching's Status), in the sheet or a
 * sidebar's fold: each a link with its icon, label and count, the picked one
 * white (the pill glides to a new pick); under them, once, a caption.
 * `onPick` gets the press and the option's key.
 */
export default function PickRows({
  active,
  caption,
  onPick,
  options,
}: Readonly<{
  /** The picked option's key */
  active: string;
  caption?: string | null;
  onPick: Pick;
  options: ReadonlyArray<PickOption>;
}>) {
  const rows = useRef<HTMLUListElement>(null);
  const glide = usePillGlide(rows, active);
  const pick = useCallback<Pick>(
    (event, key) => {
      glide();
      onPick(event, key);
    },
    [glide, onPick],
  );
  return (
    <>
      <ul className="relative flex flex-col gap-0.5" ref={rows}>
        {options.map((option) => (
          <Row
            key={option.key}
            on={option.key === active}
            onPick={pick}
            option={option}
          />
        ))}
      </ul>
      {caption ? (
        <p className="px-3 pt-2 text-caption text-white/60">{caption}</p>
      ) : null}
    </>
  );
}
