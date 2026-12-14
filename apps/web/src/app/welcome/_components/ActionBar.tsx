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
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-32 bg-linear-to-t from-[rgb(10_13_14/0.92)] from-30% to-transparent"
      />
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-[max(16px,env(safe-area-inset-bottom))] md:pb-8"
        ref={clearToastOver}
      >
        <div className="pointer-events-auto flex items-center gap-3">
          {onBack ? (
            <Button
              icon={arrowLeftGlyph}
              onClick={onBack}
              size="lg"
              variant="glass"
            >
              {WELCOME_COPY.actions.back}
            </Button>
          ) : null}
          <Button
            aria-disabled={blocked}
            className="w-[220px] justify-center"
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
    </>
  );
}
