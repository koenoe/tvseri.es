import ButtonLink from '@/components/ui/button/ButtonLink';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';

const NOTICE = cn('flex flex-col items-start gap-3', CARD_SURFACE, CARD_PAD);

/**
 * After the API accepted the deletion: you are signed out and the rest goes
 * within about half an hour.
 */
export default function DeletedNotice() {
  return (
    <div className={NOTICE} role="status">
      <b className="text-title-3">Account deleted</b>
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
