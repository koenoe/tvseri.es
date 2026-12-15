import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import { WELCOME_POSTER_GRID, WIDE_COLUMN } from '../layout';
import { POSTER_SLOT_INDICES, posterSlotClass } from '../viewportFit';
import WelcomeScroll from '../WelcomeScroll';
import { BAR, FootGhost, HeadGhost } from './parts';

/**
 * Steps 2 and 3 (Watching, Watched): the head, the search field, Watched's
 * tabs (`withTabs`), and the poster grid the viewport fits (`subline`: a
 * second line under each title)
 */
export default function GridGhost({
  subline = false,
  withTabs = false,
}: Readonly<{ subline?: boolean; withTabs?: boolean }>) {
  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <div className={WIDE_COLUMN}>
          <HeadGhost
            bodyLines={withTabs ? 2 : 1}
            titleWidth={
              withTabs ? 'w-[min(460px,82vw)]' : 'w-[min(440px,80vw)]'
            }
          />
          <div className="flex flex-col items-stretch gap-5">
            <span
              className={cn(
                'mx-auto block h-12 w-full max-w-[560px] rounded-full',
                GHOST_FILL,
              )}
            />
            {withTabs ? (
              <div className="flex min-h-10 w-full justify-center">
                <span
                  className={cn(
                    'block h-10 w-72 max-w-full rounded-full',
                    GHOST_FILL,
                  )}
                />
              </div>
            ) : null}
          </div>
          <div className={WELCOME_POSTER_GRID}>
            {POSTER_SLOT_INDICES.map((key) => {
              const slotClass = cn('flex flex-col gap-2', posterSlotClass(key));
              return (
                <div className={slotClass} key={key}>
                  <span
                    className={cn('block aspect-2/3 rounded-12', GHOST_FILL)}
                  />
                  <div className="flex flex-col gap-1.5 px-0.5">
                    <span className={cn(BAR, 'h-4 w-3/4')} />
                    {subline ? <span className={cn(BAR, 'h-3 w-1/2')} /> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </WelcomeScroll>
      <FootGhost />
    </div>
  );
}
