'use client';

import Button from '@/components/ui/button/Button';
import { arrowLeftGlyph, arrowRightGlyph } from '@/components/ui/icon/glyphs';
import { clearToastOver } from '@/components/ui/toast/clearToast';
import { WELCOME_COPY } from '@/lib/welcome/copy';

/**
 * The step's floating pills over the scrolling page: Back on glass (not on
 * the first step) beside the step's own button, which says what it does
 * (Skip this step, Continue with 3, Done) at one fixed width, so its words
 * change without moving anything. A scrim under them so the grid fades out
 * beneath, never behind text; `clearToastOver` lifts the uniform Undo toast
 * cleanly above the bar.
 */
export default function ActionBar({
  disabled = false,
  label,
  last = false,
  onBack,
  onPrimary,
  pending = false,
}: Readonly<{
  disabled?: boolean;
  label: string;
  last?: boolean;
  onBack: (() => void) | null;
  onPrimary: () => void;
  pending?: boolean;
}>) {
  const blocked = disabled || undefined;
  const trailing = last ? undefined : arrowRightGlyph;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-between bg-[linear-gradient(180deg,transparent,rgb(10_13_14/0.55)_45%,rgb(10_13_14/0.9))] px-4 pt-8 pb-[max(16px,env(safe-area-inset-bottom))] md:justify-end md:px-8 md:pb-6"
      ref={clearToastOver}
    >
      <div className="pointer-events-auto flex w-full items-center justify-between gap-2 md:w-auto md:justify-end">
        {onBack ? (
          <Button
            className="shadow-[0_10px_24px_-8px_rgb(0_0_0/0.6)]"
            icon={arrowLeftGlyph}
            onClick={onBack}
            size="lg"
            variant="glass"
          >
            {WELCOME_COPY.actions.back}
          </Button>
        ) : (
          <span className="md:hidden" />
        )}
        <Button
          aria-disabled={blocked}
          className="min-w-[176px] justify-center shadow-[0_10px_24px_-8px_rgb(0_0_0/0.6)]"
          onClick={blocked ? undefined : onPrimary}
          pending={pending}
          size="lg"
          trailingIcon={trailing}
          variant="primary"
        >
          <span className="truncate tabular-nums">{label}</span>
        </Button>
      </div>
    </div>
  );
}
