'use client';

import Button from '@/components/ui/button/Button';
import {
  arrowLeftGlyph,
  arrowRightGlyph,
  checkGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { clearToastOverPageBar } from '@/components/ui/toast/clearToast';
import cn from '@/lib/cn';
import { WELCOME_COPY } from '@/lib/welcome/copy';
import {
  ACTION_BAR_BUTTONS,
  ACTION_BAR_PRIMARY,
  actionBarClass,
} from './layout';
import OfflineLine from './OfflineLine';

/** `-ml-1.5` takes back its padding: the check lines up with the logo's edge */
const QUIET_CLASS =
  'pointer-events-auto -ml-1.5 inline-flex h-11 cursor-pointer items-center gap-1.5 px-1.5 text-body-sm font-medium whitespace-nowrap text-white/60 transition-colors hover:text-white disabled:pointer-events-none disabled:opacity-50';

/** The bar's quiet way out on the left (the last step's Skip & finish) */
export type QuietAction = Readonly<{
  busy: boolean;
  label: string;
  onClick: () => void;
}>;

/** What the primary does: a click, or submitting the step's form (`form` id) */
export type PrimaryAction = (() => void) | Readonly<{ form: string }>;

/**
 * The welcome's bottom bar, rendered once outside the sliding page: Back on
 * glass beside the step's primary at one place on every step, and an
 * optional quiet action on the left; above them while offline, the
 * offline line (`OfflineLine`). The toast sits above it all.
 */
export default function ActionBar({
  disabled = false,
  label,
  last = false,
  offline,
  onBack,
  primary,
  quiet = null,
}: Readonly<{
  disabled?: boolean;
  label: string;
  last?: boolean;
  /** The offline line's words */
  offline: string;
  onBack: (() => void) | null;
  primary: PrimaryAction;
  quiet?: QuietAction | null;
}>) {
  const blocked = disabled || undefined;
  const trailing = last ? undefined : arrowRightGlyph;
  // the offline line takes a row of its own from md
  const barClass = cn(actionBarClass('fixed', quiet !== null), 'md:flex-wrap');
  const buttonsClass = cn('pointer-events-auto', ACTION_BAR_BUTTONS);
  const primaryClass = cn(ACTION_BAR_PRIMARY, 'shadow-tile-deep');
  // A form's own submit checks it can go: the button only says it can't
  const submits = typeof primary !== 'function';
  const onPrimary = blocked || submits ? undefined : primary;
  return (
    <div
      className={barClass}
      data-quiet={quiet ? '' : undefined}
      data-slot="welcome-foot"
      ref={clearToastOverPageBar}
    >
      <OfflineLine text={offline} />
      {quiet ? (
        <button
          className={QUIET_CLASS}
          disabled={quiet.busy}
          onClick={quiet.onClick}
          type="button"
        >
          <Icon className="shrink-0 opacity-75" glyph={checkGlyph} size={14} />
          <span>{quiet.label}</span>
        </button>
      ) : null}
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
          variant="primary"
        >
          <span className="truncate tabular-nums">{label}</span>
        </Button>
      </div>
    </div>
  );
}
