import { Suspense } from 'react';

import { isUnavailable } from '@/lib/cache/unavailable';
import { defaultShelf } from '@/lib/profile/shelfQuery';
import BlockError from '../../_components/blocks/BlockError';
import SidebarRule from '../../_components/shell/SidebarRule';
import { libraryRead } from '../../_data/libraryRead';
import { getProfile, type ProfileParams } from '../../_data/profile';
import { loadLibrarySummary } from '../_data/library';
import { ChipGhosts, NavGhostRows } from './ShelfGhosts';
import { ShelfChips, ShelfNav } from './ShelfLinks';
import ShelvesHint from './ShelvesHint';
import { ShelvesHeading } from './shelfNavParts';

type Props = Readonly<{ params: ProfileParams }>;

/**
 * What the nav and the chips need: the profile and the shared summary read,
 * which starts at once beside it (by `@username`, deduped per render)
 */
async function shelfLinks(params: ProfileParams) {
  const counted = libraryRead(params).then((start) =>
    start ? loadLibrarySummary(start.read) : null,
  );
  const [profile, summary] = await Promise.all([getProfile(params), counted]);
  const counts = summary === null || isUnavailable(summary) ? null : summary;
  return {
    links: {
      counts,
      defaultShelf: defaultShelf(profile.viewer, counts),
      username: profile.user.username,
    },
    owner: profile.viewer === 'owner',
  } as const;
}

async function Nav({ params }: Props) {
  const { links, owner } = await shelfLinks(params);
  return (
    <>
      <ShelfNav {...links} />
      {owner && links.counts ? (
        <ShelvesHint counts={links.counts} username={links.username} />
      ) : null}
    </>
  );
}

async function Chips({ params }: Props) {
  const { links } = await shelfLinks(params);
  return <ShelfChips {...links} />;
}

/** The nav before the counts land: its rows with ghost counts */
function NavSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col gap-0.5"
      data-placeholder="shelf-nav"
    >
      <ShelvesHeading />
      <NavGhostRows />
    </div>
  );
}

/**
 * The Library's sidebar under the identity (from `lg`): a rule,
 * then the shelves. Below `lg` (no sidebar) the chips sit under the tabs.
 */
export function ShelfAside({ params }: Props) {
  return (
    <div className="-mt-2 flex flex-col gap-7 max-lg:hidden">
      <SidebarRule />
      <BlockError fallback={<NavSkeleton />} title="Shelves">
        <Suspense fallback={<NavSkeleton />}>
          <div data-slot="shelf-nav">
            <Nav params={params} />
          </div>
        </Suspense>
      </BlockError>
    </div>
  );
}

/** The shelf chips under the tabs below `lg` (no sidebar); one row, so nothing moves when they land */
export function ShelfChipRow({ params }: Props) {
  const ghosts = (
    <div aria-hidden="true" data-placeholder="shelf-chips">
      <div className="-mx-gutter flex animate-ghost gap-2 overflow-hidden px-gutter">
        <ChipGhosts />
      </div>
    </div>
  );
  return (
    <div className="lg:hidden">
      <BlockError fallback={ghosts} look="line" title="Shelves">
        <Suspense fallback={ghosts}>
          <div data-slot="shelf-chips">
            <Chips params={params} />
          </div>
        </Suspense>
      </BlockError>
    </div>
  );
}
