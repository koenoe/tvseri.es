import {
  POPULAR_CARD_CLASS,
  POPULAR_FILTER_CLASS,
  POPULAR_GRID_CLASS,
  POPULAR_HEAD_CLASS,
  POPULAR_MORE_CLASS,
  POPULAR_TITLE_CLASS,
} from '@/components/services/popularStyles';
import InputShell from '@/components/ui/field/InputShell';
import { FLAT } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL, GHOST_FILL_OVER } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import { CENTERED_WIDE_COLUMN } from '../layout';
import { SERVICE_SLOT_INDICES, serviceSlotClass } from '../viewportFit';
import WelcomeScroll from '../WelcomeScroll';
import { BAR_OVER, FootGhost, HeadGhost } from './parts';

const CARD_CLASS = cn(
  POPULAR_CARD_CLASS,
  'gap-7 shadow-none md:p-7',
  GHOST_FILL,
);
const FILTER_CLASS = cn(POPULAR_FILTER_CLASS, 'ml-0', FLAT);
const HEAD_CLASS = cn(POPULAR_HEAD_CLASS, 'mb-0 justify-between');
const MORE_CLASS = cn(POPULAR_MORE_CLASS, 'self-center pt-1');

/** Step 1 (`ServicesStep`): the head and its pill, the Popular card's tiles */
export default function ServicesGhost() {
  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <div className={CENTERED_WIDE_COLUMN}>
          <HeadGhost pill titleWidth="w-[min(480px,82vw)]" />
          <div className={CARD_CLASS}>
            <div className="flex flex-col gap-3.5">
              <div className={HEAD_CLASS}>
                <span className={POPULAR_TITLE_CLASS}>
                  <span
                    className={cn(
                      'size-2 shrink-0 rounded-full',
                      GHOST_FILL_OVER,
                    )}
                  />
                  <span className={cn(BAR_OVER, 'h-5 w-48')} />
                </span>
                <div className="ml-auto flex items-center gap-3 max-md:w-full max-md:flex-wrap">
                  <span className={cn(BAR_OVER, 'h-4 w-16')} />
                  <InputShell className={FILTER_CLASS}>
                    <span className="size-4" />
                  </InputShell>
                </div>
              </div>
              {/* the region line: two lines below sm (`RegionLine`) */}
              <div className="flex items-start gap-2">
                <span className="flex h-5 shrink-0 items-center">
                  <span className={cn(BAR_OVER, 'h-3.5 w-5')} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="flex h-5 items-center gap-2">
                    <span className={cn(BAR_OVER, 'h-4 w-60 max-w-full')} />
                    <span
                      className={cn(
                        BAR_OVER,
                        'h-4 w-12 shrink-0 max-sm:hidden',
                      )}
                    />
                  </span>
                  <span className="flex h-5 items-center sm:hidden">
                    <span className={cn(BAR_OVER, 'h-4 w-40')} />
                  </span>
                </span>
              </div>
            </div>
            <div className={POPULAR_GRID_CLASS}>
              {SERVICE_SLOT_INDICES.map((key) => {
                const tileClass = cn(
                  'flex flex-col items-center gap-2 rounded-16 px-2 pt-4 pb-3',
                  GHOST_FILL_OVER,
                  serviceSlotClass(key),
                );
                return (
                  <span className={tileClass} key={key}>
                    <span
                      className={cn(
                        'size-14 rounded-14 max-md:size-11',
                        GHOST_FILL_OVER,
                      )}
                    />
                    <span className={cn(BAR_OVER, 'h-3.5 w-14')} />
                  </span>
                );
              })}
            </div>
            <span className={MORE_CLASS}>
              <span className={cn(BAR_OVER, 'h-4 w-24')} />
            </span>
          </div>
        </div>
      </WelcomeScroll>
      <FootGhost withBack={false} />
    </div>
  );
}
