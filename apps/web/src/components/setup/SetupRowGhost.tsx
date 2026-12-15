import { SETUP_PARTS } from '@tvseri.es/schemas';

import { ButtonFace, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { SETUP_COPY } from '@/lib/welcome/copy';

import {
  SETUP_BAR,
  SETUP_BARS,
  SETUP_CARD,
  SETUP_COPY_WRAP,
  SETUP_EYEBROW,
  SETUP_LEFT,
  SETUP_SLOT,
  SETUP_STAGE,
} from './setupLayout';

const BAR = cn(SETUP_BAR, GHOST_FILL);
const SERVICE_GHOSTS = [0, 1, 2, 3, 4, 5] as const;
const SERVICE_TILE = cn(
  'size-12 rounded-[13px] md:size-15 md:rounded-16',
  GHOST_FILL,
);
const POSTER_SIDE = cn(
  'aspect-2/3 w-[84px] rounded-10 lg:w-[92px]',
  GHOST_FILL,
);
const POSTER_CENTER = cn(
  'aspect-2/3 w-[96px] rounded-10 lg:w-[104px]',
  GHOST_FILL,
);
const HISTORY_TILE = cn(
  'size-12 rounded-[13px] md:size-15 md:rounded-16',
  GHOST_FILL,
);

const ONLY_POSTERS =
  'hidden [html[data-setup=watched]_&]:flex [html[data-setup=watching]_&]:flex';
const ONLY_USERNAME = 'hidden [html[data-setup=username]_&]:flex';
const ONLY_HISTORY = 'hidden [html[data-setup=history]_&]:flex';
const ONLY_SERVICES =
  'grid [html[data-setup=history]_&]:hidden [html[data-setup=username]_&]:hidden [html[data-setup=watched]_&]:hidden [html[data-setup=watching]_&]:hidden';

/**
 * The card before it streams in: exact `SETUP_CARD` box, eyebrow + five bars,
 * headline + two body lines, CTA ghost, and a step-aware right-hand stage ghost
 * driven by `html[data-setup=<step>]` (`htmlHints.ts`) so Services, Watching,
 * Watched, Username, and History each land in place with zero shift.
 */
export default function SetupRowGhost({
  className,
}: Readonly<{ className?: string }>) {
  const classes = cn('@container', PULSE, className);
  return (
    <div aria-hidden className={classes} data-placeholder={SETUP_SLOT}>
      <div className={SETUP_CARD}>
        <div className={SETUP_LEFT}>
          <div className={SETUP_EYEBROW}>
            <span className="inline-flex items-center gap-2.5 text-title-3 whitespace-nowrap text-white">
              <span className="size-2 shrink-0 rounded-full bg-white/15" />
              {SETUP_COPY.title}
            </span>
            <TextLine className="text-body-sm" width="w-20" />
            <span className={SETUP_BARS}>
              {SETUP_PARTS.map((part) => (
                <span className={BAR} key={part} />
              ))}
            </span>
          </div>

          <div className={cn(SETUP_COPY_WRAP, 'w-full')}>
            <TextLine className="text-title-2" width="w-60 max-w-full" />
            <TextLine className="text-body-sm" width="w-[420px] max-w-full" />
            <TextLine className="text-body-sm" width="w-64 max-w-full" />
          </div>

          <div className="mt-0.5 flex w-full flex-col items-center gap-x-4 gap-y-2 @[680px]:w-auto @[680px]:flex-row">
            <ButtonFace
              className="w-full justify-center @[680px]:w-auto @[680px]:justify-start"
              size="md"
              trailingIcon={arrowRightGlyph}
              variant="primary"
            >
              {SETUP_COPY.steps.services.action}
            </ButtonFace>
            <TextLine className="text-caption @[680px]:hidden" width="w-36" />
          </div>
        </div>

        <div className={SETUP_STAGE}>
          {/* Services (default / step 0): 3×2 grid */}
          <div className={cn(ONLY_SERVICES, 'grid-cols-3 gap-2.5')}>
            {SERVICE_GHOSTS.map((key) => (
              <span className={SERVICE_TILE} key={key} />
            ))}
          </div>

          {/* Watching / Watched: fanned 3 posters */}
          <div
            className={cn(
              ONLY_POSTERS,
              'relative h-[156px] w-[240px] items-center justify-center lg:w-[264px]',
            )}
          >
            <span
              className={cn(
                POSTER_SIDE,
                'absolute -translate-x-[62px] translate-y-2 -rotate-9 lg:-translate-x-[74px]',
              )}
            />
            <span
              className={cn(
                POSTER_SIDE,
                'absolute translate-x-[62px] translate-y-2 rotate-9 lg:translate-x-[74px]',
              )}
            />
            <span className={cn(POSTER_CENTER, 'relative z-2')} />
          </div>

          {/* Username: address pill + caption */}
          <div className={cn(ONLY_USERNAME, 'flex-col items-center gap-2.5')}>
            <span className={cn('h-11 w-52 rounded-full', GHOST_FILL)} />
            <TextLine className="text-caption" width="w-36" />
          </div>

          {/* History: stacked sources + wire + TV hub */}
          <div
            className={cn(
              ONLY_HISTORY,
              'items-center justify-center gap-2.5 @[820px]:gap-4',
            )}
          >
            <div className="flex items-center">
              <span className={HISTORY_TILE} />
              <span
                className={cn(
                  HISTORY_TILE,
                  '-ml-4 translate-y-1 @[820px]:-ml-3',
                )}
              />
              <span
                className={cn(
                  HISTORY_TILE,
                  '-ml-4 -translate-y-1 @[820px]:-ml-3',
                )}
              />
            </div>
            {/* contrast-exempt: decorative arrow inside aria-hidden loading ghost */}
            <div className="flex items-center gap-1.5 text-white/15">
              <span className="flex items-center gap-1.5">
                <span className={cn('size-[5px] rounded-full', GHOST_FILL)} />
                <span className={cn('size-[5px] rounded-full', GHOST_FILL)} />
                <span className={cn('size-[5px] rounded-full', GHOST_FILL)} />
              </span>
              <Icon glyph={arrowRightGlyph} size={14} />
            </div>
            <span
              className={cn(
                'size-12 rounded-[13px] @[820px]:size-15 @[820px]:rounded-16',
                GHOST_FILL,
              )}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
