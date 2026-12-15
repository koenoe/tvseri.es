'use client';

import Button from '@/components/ui/button/Button';
import {
  arrowLeftGlyph,
  arrowRightGlyph,
  checkGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { clearToastOver, TOAST_RIGHT } from '@/components/ui/toast/clearToast';
import cn from '@/lib/cn';
import { WELCOME_COPY } from '@/lib/welcome/copy';

const QUIET_CLASS =
  'pointer-events-auto inline-flex h-11 cursor-pointer items-center gap-1.5 px-1.5 text-body-sm font-medium whitespace-nowrap text-white/65 transition-colors hover:text-white disabled:pointer-events-none disabled:opacity-50';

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
 * The Welcome stage's stationary bottom navigation bar (rendered once outside
 * `PageSlide` inside `WELCOME_STAGE`): Back on glass beside the step's primary
 * button at one exact, unchanging coordinate across all five steps, with an
 * optional quiet secondary action anchored bottom-left (Step 5's dismiss).
 */
export default function ActionBar({
  disabled = false,
  label,
  last = false,
  onBack,
  onPrimary,
  onQuiet = null,
  pending = false,
  quietDisabled = false,
  quietLabel,
}: Readonly<{
  disabled?: boolean;
  label: string;
  last?: boolean;
  onBack: (() => void) | null;
  onPrimary: () => void;
  onQuiet?: (() => void) | null;
  pending?: boolean;
  quietDisabled?: boolean;
  quietLabel?: string;
}>) {
  const blocked = disabled || undefined;
  const trailing = last ? undefined : arrowRightGlyph;
  const hasQuiet = Boolean(onQuiet && quietLabel);
  const barClass = cn(
    'pointer-events-none fixed inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom))] z-20 mx-auto flex w-full max-w-page flex-col items-start gap-2 px-gutter pt-3 md:bottom-12 md:flex-row md:items-center md:gap-2',
    hasQuiet ? 'md:justify-between' : 'md:justify-end',
  );
  return (
    <div className={barClass} ref={alignToastToActionBar}>
      {hasQuiet && onQuiet ? (
        <button
          className={QUIET_CLASS}
          disabled={quietDisabled}
          onClick={onQuiet}
          type="button"
        >
          <Icon className="shrink-0 opacity-75" glyph={checkGlyph} size={14} />
          <span>{quietLabel}</span>
        </button>
      ) : null}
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
