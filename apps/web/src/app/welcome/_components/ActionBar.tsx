'use client';

import Button from '@/components/ui/button/Button';
import { arrowLeftGlyph, arrowRightGlyph } from '@/components/ui/icon/glyphs';
import { clearToastOver } from '@/components/ui/toast/clearToast';
import { WELCOME_COPY } from '@/lib/welcome/copy';

/**
 * The step's navigation pills: Back on glass (not on the first step) beside
 * the step's primary button (Skip this step, Continue with 3, Done).
 *
 * - `inline` (Services, Username, History): sits directly underneath the step's
 *   card inside `<main>` so tall monitors never strand the CTA 400px away at
 *   the viewport floor, while `sticky bottom-8` keeps it reachable whenever
 *   the step expands past the fold (e.g. "Show all 132").
 * - floating default (Watching, Watched): pinned over the masked scrolling
 *   poster grid inside `max-w-page`.
 */
export default function ActionBar({
  disabled = false,
  inline = false,
  label,
  last = false,
  onBack,
  onPrimary,
  pending = false,
}: Readonly<{
  disabled?: boolean;
  inline?: boolean;
  label: string;
  last?: boolean;
  onBack: (() => void) | null;
  onPrimary: () => void;
  pending?: boolean;
}>) {
  const blocked = disabled || undefined;
  const trailing = last ? undefined : arrowRightGlyph;
  const controls = (
    <div className="pointer-events-auto flex w-full items-center justify-between gap-2 md:w-auto md:justify-end">
      {onBack ? (
        <Button
          className="shadow-tile-deep"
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
        className="min-w-[176px] justify-center shadow-tile-deep"
        onClick={blocked ? undefined : onPrimary}
        pending={pending}
        size="lg"
        trailingIcon={trailing}
        variant="primary"
      >
        <span className="truncate tabular-nums">{label}</span>
      </Button>
    </div>
  );

  if (inline) {
    return (
      <div
        className="pointer-events-none sticky bottom-[max(16px,env(safe-area-inset-bottom))] z-20 flex w-full items-center justify-between gap-2 md:bottom-8 md:justify-end"
        ref={clearToastOver}
      >
        {controls}
      </div>
    );
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom))] z-20 pt-3 md:bottom-6"
      ref={clearToastOver}
    >
      <div className="mx-auto flex w-full max-w-page items-center justify-between gap-2 px-gutter md:justify-end">
        {controls}
      </div>
    </div>
  );
}
