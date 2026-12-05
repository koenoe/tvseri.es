'use client';

import { type ReactNode, useRef } from 'react';

import { useLinkGlide } from '@/components/motion/fillGlide';

import { pillRow } from './model';
import { useSelectedYear, YearPressContext } from './YearLink';

/**
 * Below 390 the third pill goes, so "More" is never cut: the row with "2026
 * so far" is 358px and may reach into the nav's right gutter (inside its
 * clip), which holds it from a 326px content box (390 less the 32px gutters).
 * The nav is the container (`PhoneHead`).
 */
const WIDE_ONLY = '@max-[326px]:hidden';

/**
 * The phone's pill row: which years have a pill depends on the year in the
 * URL (it always has one, `visiblePills`), so the row is chosen here, from
 * pills the server drew, and follows a year switch without a server render.
 * The white fill glides from the year that was open to the pill pressed
 * (`useLinkGlide`); a year picked in the sheet, Back and Forward put it in
 * place.
 */
export default function YearPills({
  more,
  pills,
}: Readonly<{
  /** "More", for more than one year */
  more: ReactNode;
  pills: ReadonlyArray<Readonly<{ year: number; pill: ReactNode }>>;
}>) {
  const list = useRef<HTMLUListElement>(null);
  const selected = useSelectedYear() ?? Number.NaN;
  const onPress = useLinkGlide(() => list.current, selected);
  const all = pills.map((item) => item.year);
  const row = pillRow(all, selected);
  const pillOf = new Map(pills.map((item) => [item.year, item.pill]));
  return (
    <YearPressContext value={onPress}>
      <ul className="flex gap-1.5" ref={list}>
        {row.pills.map(({ wideOnly, year }) => (
          <li className={wideOnly ? WIDE_ONLY : undefined} key={year}>
            {pillOf.get(year)}
          </li>
        ))}
        {row.more ? <li>{more}</li> : null}
      </ul>
    </YearPressContext>
  );
}
