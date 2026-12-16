import { ButtonFace } from '@/components/ui/ghost/ghosts';
import { arrowLeftGlyph, arrowRightGlyph } from '@/components/ui/icon/glyphs';
import { GHOST_FILL, GHOST_FILL_OVER } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import {
  ACTION_BAR_BUTTONS,
  ACTION_BAR_PRIMARY,
  actionBarClass,
  HEAD,
  HEAD_TITLE_GHOST,
  HEAD_TITLE_GHOST_BAR,
} from '../layout';

/** A text line's ghost on the page, and on a card (`BAR_OVER`) */
export const BAR = cn('block rounded-4', GHOST_FILL);
export const BAR_OVER = cn('block rounded-4', GHOST_FILL_OVER);

/** A step's title and its line, centred (`StepHead`) */
export function HeadGhost({
  bodyLines = 1,
  pill = false,
  titleWidth = 'w-[min(420px,80vw)]',
}: Readonly<{
  bodyLines?: 1 | 2;
  pill?: boolean;
  titleWidth?: string;
}>) {
  const titleClass = cn(BAR, HEAD_TITLE_GHOST_BAR, titleWidth);
  return (
    <div className={HEAD}>
      <div className={HEAD_TITLE_GHOST}>
        <span className={titleClass} />
      </div>
      <div className="flex w-full max-w-[560px] flex-col items-center gap-2">
        <span className={cn(BAR, 'h-3.5 w-[min(460px,82vw)] md:h-4')} />
        {bodyLines === 2 ? (
          <span className={cn(BAR, 'h-3.5 w-[min(320px,60vw)] md:h-4')} />
        ) : null}
      </div>
      {pill ? (
        <div className="pt-2">
          <span className={cn('block h-6 w-56 rounded-full', GHOST_FILL)} />
        </div>
      ) : null}
    </div>
  );
}

/** The action bar (`ActionBar`): Back, the primary, the last step's quiet way out */
export function FootGhost({
  last = false,
  withBack = true,
}: Readonly<{ last?: boolean; withBack?: boolean }>) {
  const barClass = actionBarClass('absolute', last);
  return (
    <div
      aria-hidden="true"
      className={barClass}
      data-quiet={last ? '' : undefined}
    >
      {last ? (
        <span className="inline-flex h-11 items-center gap-1.5 px-1.5">
          <span className={cn(BAR, 'size-3.5 rounded-full')} />
          <span className={cn(BAR, 'h-3.5 w-22')} />
        </span>
      ) : null}
      <div className={ACTION_BAR_BUTTONS}>
        {withBack ? (
          <ButtonFace icon={arrowLeftGlyph} size="lg" variant="glass">
            {WELCOME_COPY.actions.back}
          </ButtonFace>
        ) : (
          <span className="md:hidden" />
        )}
        <ButtonFace
          className={ACTION_BAR_PRIMARY}
          size="lg"
          trailingIcon={last ? undefined : arrowRightGlyph}
          variant="primary"
        >
          {last ? WELCOME_COPY.actions.doneForNow : WELCOME_COPY.actions.skip}
        </ButtonFace>
      </div>
    </div>
  );
}
