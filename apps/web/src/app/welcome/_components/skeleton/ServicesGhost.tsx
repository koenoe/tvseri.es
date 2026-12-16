import {
  PICK_CARD_CLASS,
  PICK_COUNT_CLASS,
  PICK_MORE_CLASS,
  PICK_TITLE_CLASS,
  PICK_TOOLS_CLASS,
  POPULAR_FILTER_CLASS,
  POPULAR_HEAD_CLASS,
  POPULAR_TITLE_CLASS,
} from '@/components/services/popularStyles';
import InputShell from '@/components/ui/field/InputShell';
import { FLAT, TextGhost, TextLine } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL_OVER } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { popularLabel } from '@/lib/watchProviders/popular';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import { CENTERED_WIDE_COLUMN } from '../layout';
import {
  REGION_CHANGE_WORD,
  REGION_LINE,
  REGION_TEXT,
} from '../steps/services/regionLineStyles';
import ServiceGhostGrid from '../steps/services/ServiceGhostGrid';
import { TopPillGhost } from '../TopPill';
import WelcomeScroll from '../WelcomeScroll';
import { BAR_OVER, FootGhost, HeadGhost } from './parts';

const CARD_CLASS = cn(PICK_CARD_CLASS, 'shadow-none', GHOST_FILL_OVER);
const FILTER_CLASS = cn(POPULAR_FILTER_CLASS, 'ml-0', FLAT);
const HEAD_CLASS = cn(POPULAR_HEAD_CLASS, 'mb-0');
const DOT = cn('size-2 shrink-0 rounded-full', GHOST_FILL_OVER);

/** A usual country, for the lines that name the member's */
const COUNTRY = 'United Kingdom';
const TITLE = popularLabel(COUNTRY, '');
const REGION = fill(WELCOME_COPY.region.line, {
  country: COUNTRY,
  origin: WELCOME_COPY.region.fromBrowser,
});

/**
 * Step 1 (`ServicesStep`): the head and its pill, then the picker's card
 * (`PopularCard`) in its own classes: the title and count, the filter, the
 * region line, the tiles the viewport fits and Show all
 */
export default function ServicesGhost() {
  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <div className={CENTERED_WIDE_COLUMN}>
          <HeadGhost
            body={WELCOME_COPY.services.body}
            title={WELCOME_COPY.services.title}
          >
            <div className="max-w-full pt-2">
              <TopPillGhost />
            </div>
          </HeadGhost>
          <div className={CARD_CLASS} data-placeholder="welcome-card">
            <div className="flex flex-col gap-3.5">
              <div className={HEAD_CLASS}>
                <span className={POPULAR_TITLE_CLASS}>
                  <span className={DOT} />
                  <TextGhost as="span" className={PICK_TITLE_CLASS}>
                    {TITLE}
                  </TextGhost>
                </span>
                <div className={PICK_TOOLS_CLASS}>
                  <TextGhost as="span" className={PICK_COUNT_CLASS}>
                    {WELCOME_COPY.services.none}
                  </TextGhost>
                  <InputShell className={FILTER_CLASS}>
                    <span className="size-4" />
                  </InputShell>
                </div>
              </div>
              <div className={REGION_LINE}>
                <span className="flex h-5 shrink-0 items-center">
                  <span className={cn(BAR_OVER, 'h-3.5 w-5')} />
                </span>
                <TextGhost className={REGION_TEXT}>
                  {REGION}{' '}
                  <span className={REGION_CHANGE_WORD}>
                    {WELCOME_COPY.region.change}
                  </span>
                </TextGhost>
              </div>
            </div>
            <ServiceGhostGrid />
            <span className={PICK_MORE_CLASS}>
              <TextLine className="text-body-sm" width="w-24" />
            </span>
          </div>
        </div>
      </WelcomeScroll>
      <FootGhost withBack={false} />
    </div>
  );
}
