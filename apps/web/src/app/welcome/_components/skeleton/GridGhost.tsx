import {
  segmentedItemStyles,
  segmentedStyles,
} from '@/components/ui/button/buttonStyles';
import { FLAT } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { watchedTabs } from '@/lib/welcome/answer';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import { PosterGhostGrid, posterSubline } from '../grid/PosterGhost';
import { WIDE_COLUMN } from '../layout';
import WelcomeScroll from '../WelcomeScroll';
import { FootGhost, HeadGhost } from './parts';

const SEARCH = cn(
  'mx-auto block h-12 w-full max-w-[560px] rounded-full',
  GHOST_FILL,
);
const TABS = segmentedStyles({ className: FLAT });
const TAB = segmentedItemStyles({ className: 'max-sm:px-2.5' });
/** The tabs of a member with services, the usual row (its height is any row's) */
const WATCHED_TABS = watchedTabs(true);
const TAB_LABELS = WATCHED_TABS.map((tab) => tab.label);
/** Each step's first list: Watching's own, Watched's first tab */
const FIRST_LIST_SUBLINE = {
  watched: posterSubline(WATCHED_TABS[0]?.list ?? 'top-rated'),
  watching: posterSubline('watching'),
} as const;

/**
 * Steps 2 and 3 (`WatchingStep`, `WatchedStep`): the head in the step's
 * words, the search field, Watched's tabs, and the poster grid the viewport
 * fits
 */
export default function GridGhost({
  mode,
}: Readonly<{ mode: 'watched' | 'watching' }>) {
  const words = WELCOME_COPY[mode];
  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <div className={WIDE_COLUMN}>
          <HeadGhost body={words.body} title={words.title} />
          <div className="flex flex-col items-stretch gap-5">
            <span className={SEARCH} data-placeholder="welcome-search" />
            {mode === 'watched' ? (
              <div className="flex max-w-full justify-center">
                <div className="max-w-full overflow-hidden">
                  <div className={TABS} data-placeholder="welcome-tabs">
                    {TAB_LABELS.map((label) => (
                      <span className={TAB} key={label}>
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
          <PosterGhostGrid subline={FIRST_LIST_SUBLINE[mode]} />
        </div>
      </WelcomeScroll>
      <FootGhost />
    </div>
  );
}
