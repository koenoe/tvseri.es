import { CLAMP_GAP, READ_MORE_ROW } from '@/components/ui/fold/clampLayout';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import { ActionButtonsSkeleton } from '../actions/ActionButtons';
import { CIRCLE_BOXES } from '../circle/circleBoxes';
import YourCircleGhost from '../circle/YourCircleGhost';
import {
  PROMPT_CELL,
  PROMPT_FRAME,
  PromptGhost,
} from '../first-tracking/PromptCard';
import { ProgressSkeleton } from '../progress/ProgressBar';
import {
  PHONE_RATING_PROVIDER_GHOST,
  RatingAndProviderGhosts,
} from '../where-to-watch/RatingAndProvider';
import HeroGrid from './HeroGrid';
import {
  HERO_ACTIONS_ROW,
  HERO_DESCRIPTION,
  HERO_META_ROW,
  HERO_PROMPT_SLOT,
  HERO_RATING_CELL,
  HERO_SPACER,
  HERO_TITLE_GROUP,
} from './heroLayout';
import { ImdbRatingSkeleton } from './ImdbRating';

/** A bar inside a pulsing block (the meta row, the description) */
const BAR = cn('rounded-4', GHOST_FILL);
const YEAR_BAR = `h-3.5 w-14 ${BAR}`;
const SEASONS_BAR = `ml-4 h-3.5 w-20 ${BAR}`;
/** Narrower on phones, where it starts a line of its own (`HeroMeta`) */
const GENRES_BAR = `ml-4 h-3.5 w-16 max-md:ml-0 md:w-40 ${BAR}`;
/** The genres' own 20px line on phones; from md the bar sits in the row */
const GENRES_LINE =
  'flex h-5 items-center max-md:order-last max-md:basis-full md:contents';

const TITLE_GHOST = cn(
  'block h-20 w-[300px] rounded-8 md:h-24 md:w-[420px]',
  GHOST_FILL,
  PULSE,
);

const META_GHOST = cn(HERO_META_ROW, 'max-md:flex-wrap max-md:gap-y-1', PULSE);
/** Laid out as `ClampedText` with Read more (`HeroSynopsis`): the lines, then the control under them */
const DESCRIPTION_GHOST = cn(
  HERO_DESCRIPTION,
  'flex flex-col',
  CLAMP_GAP,
  PULSE,
);

/**
 * The description's three lines (its clamp): 22px lines on phones, 28px on
 * desktop, the last one shorter.
 */
const DESCRIPTION_LINES = ['w-full', 'w-full', 'w-3/5'].map((bar, index) => ({
  bar: `h-3 ${BAR} ${bar}`,
  key: index,
}));
const DESCRIPTION_LINE = 'flex h-[22px] items-center md:h-7';

/**
 * The typical synopsis overflows three lines on phones only, so Read more's
 * row is there on phones
 */
const TOGGLE_GHOST = cn('flex items-center md:hidden', READ_MORE_ROW);
const TOGGLE_BAR = `h-2.5 w-15 ${BAR}`;

/**
 * The hero for a show that is not known yet (the page's loading shell): the
 * hero's own grid and cells, with quiet bars where the title, facts,
 * description and actions go. The description is the typical show's: its
 * three-line clamp, with Read more on phones; the actions are the four
 * circles and the rating.
 */
export default function HeroSkeleton() {
  return (
    <HeroGrid seriesId={0}>
      <div aria-hidden="true" className={HERO_SPACER} />
      <div className={HERO_TITLE_GROUP}>
        <span className={TITLE_GHOST} />
        <div className={META_GHOST}>
          <span className={YEAR_BAR} />
          <span className={SEASONS_BAR} />
          <span className={GENRES_LINE}>
            <span className={GENRES_BAR} />
          </span>
          <RatingAndProviderGhosts className={PHONE_RATING_PROVIDER_GHOST} />
        </div>
        <ProgressSkeleton />
      </div>
      <div className={HERO_PROMPT_SLOT} data-placeholder="first-tracking">
        <div className={CIRCLE_BOXES.line.slot}>
          <YourCircleGhost variant="line" />
        </div>
        {/* The prompt's box (most shows ask it) as flat ghosts; Your
            circle's line takes its place where the card won't show */}
        <div className={PROMPT_FRAME} data-prompt-ghost="">
          <div className={PROMPT_CELL}>
            <PromptGhost />
          </div>
        </div>
      </div>
      <div aria-hidden="true" className={DESCRIPTION_GHOST}>
        <div>
          {DESCRIPTION_LINES.map(({ bar, key }) => (
            <span className={DESCRIPTION_LINE} key={key}>
              <span className={bar} />
            </span>
          ))}
        </div>
        <span className={TOGGLE_GHOST}>
          <span className={TOGGLE_BAR} />
        </span>
      </div>
      <div className={HERO_ACTIONS_ROW}>
        <div className={HERO_RATING_CELL}>
          <ImdbRatingSkeleton />
        </div>
        <ActionButtonsSkeleton />
      </div>
    </HeroGrid>
  );
}
