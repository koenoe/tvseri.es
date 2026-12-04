import Button from '@/components/ui/button/Button';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import { historyGlyph } from '@/components/ui/icon/glyphs';
import { firstAttach } from '@/lib/a11y/focusOnMount';
import cn from '@/lib/cn';

const CARD = cn(
  'flex flex-col items-start gap-3 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2',
  CARD_SURFACE,
  CARD_PAD,
);
const HEAD = 'Import undone';
const LINE =
  'Everything it added is gone. Episodes you had marked before are untouched.';

/** The card's words, said once by the region */
const SPOKEN = `${HEAD}. ${LINE}`;

/**
 * "Import undone" for screen readers. Mounted, empty, before the card and
 * kept outside its swap: a region that mounts with its text often goes
 * unannounced. Out of the flow, so it takes no gap.
 */
export function UndoneStatus({ undone }: Readonly<{ undone: boolean }>) {
  const spoken = undone ? SPOKEN : '';
  return (
    <span className="sr-only" role="status">
      {spoken}
    </span>
  );
}

/**
 * It replaces the Undo import (Undoing…) button that had the focus, which
 * would fall to the page: Start again takes it, or the card itself where it
 * has none, as it mounts. Focus moved elsewhere while the undo ran stays
 * there.
 */
const takeLostFocus = (card: HTMLDivElement | null) => {
  if (!firstAttach(card) || document.activeElement !== document.body) {
    return;
  }
  (card.querySelector('button') ?? card).focus({ preventScroll: true });
};

/**
 * After Undo import. Without `onStartAgain` (the
 * Upload step, where the drop zone is right there) it has no button.
 * Screen readers hear it from `UndoneStatus`.
 */
export default function UndoneCard({
  onStartAgain,
}: Readonly<{ onStartAgain?: () => void }>) {
  // Focusable only to hold the focus when there's no Start again
  const tabIndex = onStartAgain ? undefined : -1;
  return (
    <div className={CARD} ref={takeLostFocus} tabIndex={tabIndex}>
      <b className="text-title-3">{HEAD}</b>
      <span className="text-body-sm text-white/60">{LINE}</span>
      {onStartAgain ? (
        <Button icon={historyGlyph} onClick={onStartAgain} variant="tonal">
          Start again
        </Button>
      ) : null}
    </div>
  );
}
