'use client';

import type { WatchSource } from '@tvseri.es/schemas';
import { formatGrouped, plural } from '@tvseri.es/utils';
import Link from 'next/link';
import { type MouseEvent, type ReactNode, useCallback, useRef } from 'react';

import { usePillGlide } from '@/components/motion/usePillGlide';
import { routeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { SourceLogo } from '@/components/ui/source/SourceTag';
import cn from '@/lib/cn';
import { type CameFrom, unknownLine } from '@/lib/profile/cameFrom';
import { sourceLabel } from '@/lib/watchSource/look';

import { historyHref } from '../_lib/historyHref';
import { useDiaryJump } from '../_lib/useDiaryJump';

/**
 * A row: Jump to's month row with a leading logo (34px in the sidebar, the
 * sheet's 44px touch rows below `lg`)
 */
const ROW =
  'relative flex h-[34px] items-center gap-2.5 rounded-8 px-3 text-meta text-white/80 transition-colors hover:bg-white/6 max-lg:h-11 max-lg:text-body';
/** The picked row: white, as Jump to's month */
const ROW_ON = 'font-semibold text-[#171717] hover:bg-transparent';

function Row({
  count,
  href,
  icon,
  label,
  on,
  onPick,
}: Readonly<{
  count: number;
  href: string;
  icon: ReactNode;
  label: string;
  on: boolean;
  onPick: (event: MouseEvent<HTMLAnchorElement>) => void;
}>) {
  const classes = cn(ROW, on && ROW_ON);
  const countClasses = cn(
    'relative ml-auto tabular-nums max-lg:text-body-sm',
    on ? 'font-normal text-[rgb(23_23_23/0.6)]' : 'text-white/60',
  );
  const name = `${label}, ${plural(count, 'episode')}`;
  return (
    <li>
      <Link
        aria-current={on ? 'true' : undefined}
        aria-label={name}
        className={classes}
        href={href}
        onClick={onPick}
      >
        {on ? (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-8 bg-white"
            data-pill=""
          />
        ) : null}
        <span className="relative flex">{icon}</span>
        <span className="relative truncate">{label}</span>
        <span className={countClasses}>{formatGrouped(count)}</span>
      </Link>
    </li>
  );
}

const EVERYTHING_ICON = <Icon glyph={routeGlyph} size={16} />;

/**
 * Came from's list, shared by the sidebar's fold and the phone's sheet:
 * Everything (every episode, the header's count), then each source with a
 * count in a fixed order, so a row never moves; the picked one is white
 * and its fill glides to a row pressed (`usePillGlide`, as Jump to's
 * month). Each row is a link to `?from=` (Back, a reload and a shared
 * link keep it), read from the newest. Under them, once, why the rows
 * don't add up to Everything. `onPick` closes the sheet.
 */
export default function CameFromList({
  basePath,
  from,
  list,
  onPick,
}: Readonly<{
  basePath: string;
  from: WatchSource | null;
  list: CameFrom;
  onPick?: () => void;
}>) {
  const rows = useRef<HTMLUListElement>(null);
  const glide = usePillGlide(rows, from ?? '');
  const jump = useDiaryJump();
  const pick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      glide();
      jump(event, onPick);
    },
    [glide, jump, onPick],
  );
  const caption = unknownLine(list.unknown);
  const everything = historyHref(basePath, {});
  return (
    <>
      <ul className="relative flex flex-col gap-0.5" ref={rows}>
        <Row
          count={list.everything}
          href={everything}
          icon={EVERYTHING_ICON}
          label="Everything"
          on={from === null}
          onPick={pick}
        />
        {list.rows.map((row) => {
          const href = historyHref(basePath, { from: row.source });
          const icon = <SourceLogo source={row.source} />;
          const label = sourceLabel(row.source);
          return (
            <Row
              count={row.count}
              href={href}
              icon={icon}
              key={row.source}
              label={label}
              on={from === row.source}
              onPick={pick}
            />
          );
        })}
      </ul>
      {caption ? (
        <p className="px-3 pt-2 text-caption text-white/60">{caption}</p>
      ) : null}
    </>
  );
}
