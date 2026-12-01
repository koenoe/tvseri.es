import { useIsPresent } from 'motion/react';
import * as m from 'motion/react-m';
import { type ReactNode, useId } from 'react';

import { appearFrom } from '@/components/motion/appear';
import Button from '@/components/ui/button/Button';
import { focusOnMount } from '@/lib/a11y/focusOnMount';

import { DANGER_FILLED_BUTTON } from '../../_lib/appButtons';

type Tone = 'danger' | 'neutral';

/** A short drop in under the button that asked */
const MOTION = appearFrom({ y: -4 });

/**
 * A destructive confirm is filled red, as Delete account's is; Cancel takes
 * its weight so the two read as one pair.
 */
const CONFIRM_CLASS: Readonly<Record<Tone, string | undefined>> = {
  danger: DANGER_FILLED_BUTTON,
  neutral: undefined,
};
const CANCEL_CLASS: Readonly<Record<Tone, string | undefined>> = {
  danger: 'font-semibold',
  neutral: undefined,
};

/**
 * The inline confirm under a destructive action. Focus opens on Cancel (the
 * trigger leaves or stays behind; Cancel is the safe place for it) and
 * the group is named by its question, so both are announced. Pair it with
 * `useConfirm`, whose `cancel` hands focus back to the trigger, and render
 * it in an `AnimatePresence` (sync mode: the trigger returns in the same
 * commit) so it fades out. Leaving, it can't be pressed twice. Its 40px
 * pills match a line or two of text, so the row stays 72px tall and its
 * corners are the pills' plus its padding (20 + 16).
 */
export default function ConfirmRow({
  children,
  confirm,
  onCancel,
  onConfirm,
  pending,
  tone = 'neutral',
}: Readonly<{
  children: ReactNode;
  confirm: string;
  onCancel: () => void;
  onConfirm: () => void;
  pending: boolean;
  /** `danger` where something can't be undone: Disconnect, a new URL, Skip all */
  tone?: Tone;
}>) {
  const questionId = useId();
  // Busy: Cancel can't undo a request already sent
  const cancel = pending ? undefined : onCancel;
  const busy = pending || undefined;
  const leaving = !useIsPresent();
  return (
    <m.div
      aria-labelledby={questionId}
      className="flex flex-wrap items-center gap-3 rounded-[34px] bg-white/5 py-3.5 pr-3.5 pl-5 text-meta text-white/80"
      inert={leaving}
      role="group"
      {...MOTION}
    >
      <p className="min-w-55 flex-1" id={questionId}>
        {children}
      </p>
      <Button
        aria-disabled={busy}
        className={CANCEL_CLASS[tone]}
        onClick={cancel}
        ref={focusOnMount}
        variant="quiet"
      >
        Cancel
      </Button>
      <Button
        className={CONFIRM_CLASS[tone]}
        data-tone={tone}
        onClick={onConfirm}
        pending={pending}
        variant="tonal"
      >
        {confirm}
      </Button>
    </m.div>
  );
}
