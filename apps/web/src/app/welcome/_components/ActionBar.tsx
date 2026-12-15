'use client';

import Button from '@/components/ui/button/Button';
import { arrowLeftGlyph, arrowRightGlyph } from '@/components/ui/icon/glyphs';
import { clearToastOver, TOAST_RIGHT } from '@/components/ui/toast/clearToast';
import { WELCOME_COPY } from '@/lib/welcome/copy';

/**
 * Aligns the toast directly above the action bar on both axes: clears its
 * height vertically (`clearToastOver`) and pins the toast's right edge to the
 * centred page column (`--toast-right`) so it never drifts into wide gutters.
 */
function alignToastToActionBar(
  node: HTMLElement | null,
): (() => void) | undefined {
  const release = clearToastOver(node);
  if (!node) {
    return release;
  }
  const root = document.documentElement;
  root.style.setProperty(
    TOAST_RIGHT,
    'calc(max(0px, (100vw - var(--container-page)) / 2) + var(--spacing-gutter))',
  );
  return () => {
    release?.();
    root.style.removeProperty(TOAST_RIGHT);
  };
}

/**
 * The Welcome stage's stationary bottom-right navigation bar (rendered once
 * outside `PageSlide` inside `WELCOME_STAGE`): Back on glass beside the step's
 * primary button at one exact, unchanging coordinate across all five steps.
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
      className="pointer-events-none fixed inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom))] z-20 mx-auto flex w-full max-w-page items-center justify-between gap-2 px-gutter pt-3 md:bottom-12 md:justify-end"
      ref={alignToastToActionBar}
    >
      <div className="pointer-events-auto flex w-full items-center justify-between gap-2 md:w-auto md:justify-end">
        {onBack ? (
          <Button
            className="shrink-0 shadow-tile-deep"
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
          className="min-w-0 flex-1 justify-center shadow-tile-deep sm:min-w-[176px] sm:flex-none"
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
