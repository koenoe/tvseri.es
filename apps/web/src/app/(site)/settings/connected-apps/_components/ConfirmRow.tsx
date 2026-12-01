import { useIsPresent } from 'motion/react';
import * as m from 'motion/react-m';
import { type ReactNode, useId } from 'react';

import { appearFrom } from '@/components/motion/appear';
import Button from '@/components/ui/button/Button';
import { focusOnMount } from '@/lib/a11y/focusOnMount';
import cn from '@/lib/cn';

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
 * corners are the pills' plus its padding (20 + 16). `choice` (Disconnect's
 * "Also remove … from Your services") takes a line of its own under the
 * question, the pills then on theirs, on the right.
 */
export default function ConfirmRow({
  children,
  choice = null,
  confirm,
  onCancel,
  onConfirm,
  pending,
  tone = 'neutral',
}: Readonly<{
  children: ReactNode;
  /** An option that goes with the confirm, under the question */
  choice?: ReactNode;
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
  // On their own line, the pills sit right; a phone wraps them as before
  const cancelClass = cn(CANCEL_CLASS[tone], choice && 'md:ml-auto');
  return (
    <m.div
      aria-labelledby={questionId}
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[36px] bg-white/5 p-4 text-meta text-white/80"
      inert={leaving}
      role="group"
      {...MOTION}
    >
      <p className="min-w-55 flex-1" id={questionId}>
        {children}
      </p>
      {choice ? <div className="w-full px-1">{choice}</div> : null}
      <Button
        aria-disabled={busy}
        className={cancelClass}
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
