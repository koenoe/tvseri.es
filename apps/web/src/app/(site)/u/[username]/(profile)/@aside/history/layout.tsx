import { type ReactNode, Suspense } from 'react';

import { cookieViewer } from '@/auth/viewerContext';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import { monthIndex } from '@/lib/profile/diary';
import {
  loadCameFrom,
  loadHistoryYears,
  loadJumpWeek,
  loadOpenImport,
} from '@/lib/profile/history';
import profilePath from '@/lib/routing/profilePath';
import BlockError from '../../_components/blocks/BlockError';
import PageKindMarker from '../../_components/shell/PageKindMarker';
import SidebarRule from '../../_components/shell/SidebarRule';
import { getProfile, type ProfileParams, withToken } from '../../_data/profile';
import CameFromFold from '../../history/_components/CameFromFold';
import CameFromGhost from '../../history/_components/CameFromGhost';
import JumpHeading from '../../history/_components/JumpHeading';
import JumpTo from '../../history/_components/JumpTo';
import JumpToSkeleton from '../../history/_components/JumpToSkeleton';
import styles from './jumpScroll.module.css';

type Props = Readonly<{ params: ProfileParams }>;

/**
 * The height left under the identity (~330px), the rule and the pill
 * (96px less the headings' 36px, which scroll with the box). The gutter
 * is kept whether the list overflows or not, and the skeleton sits in the
 * same box: with a classic scrollbar the rows are as wide before and after
 * the years land. Came from sits at its top (HS Final 3), so the sticky
 * sidebar never grows taller than the window.
 */
const JUMP_SCROLL = cn(
  'max-h-[calc(100dvh-30rem+36px)] min-h-[276px] overflow-y-auto overscroll-contain [scrollbar-gutter:stable] [scrollbar-width:thin]',
  // faded at its foot while more is below, so nothing looks missing;
  // the scroll padding matches the 40px fade, so a month reached by the
  // keyboard scrolls clear of it instead of half under it
  'scroll-pb-10',
  styles.scroll,
);

/**
 * History's sidebar under the identity: a rule, then Jump to.
 * A slot layout, so a `?month=` change never remounts it. With the sidebar
 * only (`lg`): below it the month header's Jump opens the same list.
 */
export default function HistoryAside({
  children,
  params,
}: Readonly<{ children: ReactNode; params: ProfileParams }>) {
  return (
    <>
      <PageKindMarker kind="subpage" />
      <div className="-mt-4 flex flex-col max-lg:hidden">
        <SidebarRule />
        <div className="mt-5 flex min-h-0 flex-col">
          {/* the sidebar sticks: a long open year scrolls in its own box,
              so its last months stay in reach on a short screen */}
          <div className={JUMP_SCROLL}>
            <BlockError fallback={null} title="Came from">
              <Suspense fallback={<CameFromGhost />}>
                <CameFromBlock params={params} />
              </Suspense>
            </BlockError>
            <JumpHeading />
            <BlockError fallback={<JumpToSkeleton />} title="Jump to">
              <Suspense fallback={<JumpToSkeleton />}>
                <Jump params={params} />
              </Suspense>
            </BlockError>
          </div>
        </div>
      </div>
      {children}
    </>
  );
}

async function Jump({ params }: Props) {
  const profile = await getProfile(params);
  const owner = profile.viewer === 'owner';
  const [years, week] = await Promise.all([
    loadHistoryYears(profile.user.id),
    owner
      ? loadOpenImport(await cookieViewer(), owner).then((openImport) =>
          loadJumpWeek(
            { ...withToken(profile), openImport, userId: profile.user.id },
            Date.now(),
          ),
        )
      : null,
  ]);
  if (isUnavailable(years)) {
    throw new Error('Jump to: the years are unavailable');
  }
  const basePath = profilePath(profile.user.username, 'history');
  const index = monthIndex(years.years);
  const jumpWeek = week === null || isUnavailable(week) ? null : week;
  return (
    <div data-slot="history-jump">
      <JumpTo basePath={basePath} index={index} week={jumpWeek} />
    </div>
  );
}

/** Came from: the viewer's counts (members' too), hidden under two sources */
async function CameFromBlock({ params }: Props) {
  const profile = await getProfile(params);
  const { list } = await loadCameFrom(
    { ...withToken(profile), userId: profile.user.id },
    null,
  );
  if (!list) {
    return null;
  }
  const basePath = profilePath(profile.user.username, 'history');
  return <CameFromFold basePath={basePath} list={list} />;
}
