'use client';

import ButtonLink from '@/components/ui/button/ButtonLink';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';

const NOTICE = cn('flex flex-col items-start gap-3', CARD_SURFACE, CARD_PAD);

/**
 * Takes focus as it replaces the card: the dialog and the Delete account
 * button that opened it are gone, and focus would fall to the page
 */
const focusOnArrival = (node: HTMLElement | null) => {
  node?.focus({ preventScroll: true });
};

/**
 * After the API accepted the deletion: you are signed out and the rest goes
 * within about half an hour.
 */
export default function DeletedNotice() {
  return (
    <div className={NOTICE} role="status">
      <b
        className="text-title-3 outline-none"
        ref={focusOnArrival}
        tabIndex={-1}
      >
        Account deleted
      </b>
      <span className="text-body-sm text-white/60">
        You’re signed out. Your history, lists and profile are being removed and
        will be gone within about half an hour.
      </span>
      <ButtonLink href="/" icon={arrowRightGlyph} variant="tonal">
        Go to the homepage
      </ButtonLink>
    </div>
  );
}
