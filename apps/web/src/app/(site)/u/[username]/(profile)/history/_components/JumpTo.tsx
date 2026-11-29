'use client';

import { WIDE_LG } from '@/lib/media/breakpoints';
import useMediaQuery from '@/lib/media/useMediaQuery';
import useOwnSearchParams from '@/lib/navigation/useOwnSearchParams';
import { parseFrom } from '@/lib/profile/cameFrom';
import {
  type JumpYear,
  openingMonth,
  parseMonthKey,
} from '@/lib/profile/diary';
import { useActiveMonth } from '../_lib/activeMonth';
import JumpList from './JumpList';

/**
 * The sidebar's Jump to: the white month follows the diary's scroll. Until
 * the diary has said (its tracker runs after hydration), it is the month
 * the diary opens at, so the first paint already has it white and its year
 * open.
 */
export default function JumpTo({
  basePath,
  index,
  week,
}: Readonly<{
  basePath: string;
  index: ReadonlyArray<JumpYear>;
  week: Readonly<{ episodes: number; last: string | null }> | null;
}>) {
  // hidden behind another page, it keeps its month: Back moves nothing
  const query = useOwnSearchParams((pathname) => pathname === basePath);
  const from = parseMonthKey(query.get('month'));
  const source = parseFrom(query.get('from'));
  // below `lg` the sidebar is hidden: the month header's sheet has the list
  const shown = useMediaQuery(WIDE_LG);
  const opening = openingMonth(index, from);
  const active = useActiveMonth(shown) ?? opening;
  // the fold keeps the opening year in view, not the scrolled one
  const fold = { opened: opening ? Number(opening.slice(0, 4)) : null };
  return (
    <JumpList
      active={active}
      basePath={basePath}
      fold={fold}
      from={source}
      index={index}
      week={week}
    />
  );
}
