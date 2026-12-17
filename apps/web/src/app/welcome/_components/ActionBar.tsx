'use client';

import Button from '@/components/ui/button/Button';
import { arrowLeftGlyph, arrowRightGlyph } from '@/components/ui/icon/glyphs';
import { clearToastOverPageBar } from '@/components/ui/toast/clearToast';
import cn from '@/lib/cn';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import {
  ACTION_BAR_BUTTONS,
  ACTION_BAR_PRIMARY,
  actionBarClass,
} from './layout';

/** The left slot's words: what the step's foot says meanwhile */
const NOTE_CLASS = 'min-h-11 content-center text-body-sm text-white/60';

/** What the primary does: a click, or submitting the step's form (`form` id) */
export type PrimaryAction = (() => void) | Readonly<{ form: string }>;

/**
 * The welcome's bottom bar, rendered once outside the sliding page: Back on
 * glass beside the step's primary at one place on every step, and a line
 * on the left (`note`). The toast sits
 * above it. The history step's leave stays on glass until it leads
 * (`historyFoot`): a pass may still wait for its Sync now.
 */
export default function ActionBar({
  disabled = false,
  emphasis = 'primary',
  label,
  last = false,
  note = null,
  onBack,
  primary,
}: Readonly<{
  disabled?: boolean;
  emphasis?: 'glass' | 'primary';
  label: string;
  last?: boolean;
  /** The left slot's line */
  note?: string | null;
  onBack: (() => void) | null;
  primary: PrimaryAction;
}>) {
  const blocked = disabled || undefined;
  const trailing = last ? undefined : arrowRightGlyph;
  // The line fills the left slot, which stacks over the buttons on a phone
  const withLeft = note !== null;
  const barClass = actionBarClass('fixed', withLeft);
  const buttonsClass = cn('pointer-events-auto', ACTION_BAR_BUTTONS);
  const primaryClass = cn(ACTION_BAR_PRIMARY, 'shadow-tile-deep');
  // A form's own submit checks it can go: the button only says it can't
  const submits = typeof primary !== 'function';
  const onPrimary = blocked || submits ? undefined : primary;
  return (
    <div
      className={barClass}
      data-quiet={withLeft ? '' : undefined}
      data-slot="welcome-foot"
      ref={clearToastOverPageBar}
    >
      {note === null ? null : <p className={NOTE_CLASS}>{note}</p>}
      <div className={buttonsClass}>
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
          // between sm and md the primary keeps its place on the right; on a
          // phone it takes the row, flush with the column (no gap before it)
          <span className="hidden sm:max-md:block" />
        )}
        <Button
          aria-disabled={blocked}
          className={primaryClass}
          form={submits ? primary.form : undefined}
          onClick={onPrimary}
          size="lg"
          trailingIcon={trailing}
          type={submits ? 'submit' : 'button'}
          variant={emphasis}
        >
          <span className="truncate tabular-nums">{label}</span>
        </Button>
      </div>
    </div>
  );
}
