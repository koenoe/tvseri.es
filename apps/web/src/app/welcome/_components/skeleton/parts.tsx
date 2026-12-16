import type { ReactNode } from 'react';

import { ButtonFace, TextGhost } from '@/components/ui/ghost/ghosts';
import { arrowLeftGlyph, arrowRightGlyph } from '@/components/ui/icon/glyphs';
import { GHOST_FILL, GHOST_FILL_OVER } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import {
  ACTION_BAR_BUTTONS,
  ACTION_BAR_PRIMARY,
  actionBarClass,
  HEAD,
  HEAD_BODY,
  HEAD_TITLE,
} from '../layout';

/** A text line's ghost on the page, and on a card (`BAR_OVER`) */
export const BAR = cn('block rounded-4', GHOST_FILL);
export const BAR_OVER = cn('block rounded-4', GHOST_FILL_OVER);

/**
 * A step's title and its line, centred (`StepHead`): the step's own words,
 * unseen, in the head's own classes, so they wrap where the real ones do;
 * `children` under them (the services step's pill)
 */
export function HeadGhost({
  body,
  children,
  title,
}: Readonly<{ body: ReactNode; children?: ReactNode; title: string }>) {
  return (
    <div className={HEAD} data-placeholder="welcome-head">
      <TextGhost as="div" className={HEAD_TITLE} placeholder="welcome-title">
        {title}
      </TextGhost>
      <TextGhost className={HEAD_BODY} placeholder="welcome-body">
        {body}
      </TextGhost>
      {children}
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
      data-placeholder="welcome-foot"
      data-shell-quiet={last ? '' : undefined}
    >
      {last ? (
        <span className="-ml-1.5 inline-flex h-11 items-center gap-1.5 px-1.5">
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
          <span className="hidden sm:max-md:block" />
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
