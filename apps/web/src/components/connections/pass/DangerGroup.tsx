import { type ReactNode, type Ref, useId } from 'react';

import ConfirmRow from '../ConfirmRow';

const TRIGGER =
  'flex min-h-16 w-full cursor-pointer flex-col items-start gap-0.5 rounded-16 bg-white/5 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-white/8';

/** The confirm's own parts; its question is the group's line */
type Confirm = Readonly<{
  /** An option that goes with the confirm (`ConfirmRow`'s `choice`) */
  choice?: ReactNode;
  /** The confirm's button: "Disconnect Netflix" */
  label: string;
  onCancel: () => void;
  onConfirm: () => void;
  pending: boolean;
}>;

/**
 * A destructive action as a group on a pass's page (`passes-spec` §1.3,
 * Disconnect): its name in danger over its message, the whole panel the
 * button. Pressed, it gives way to its confirm, whose question is that same
 * message, so the warning reads once. `confirm` is the caller's open
 * confirm (`useConfirm`), null while it rests.
 */
export default function DangerGroup({
  confirm,
  label,
  line,
  onPress,
  ref,
}: Readonly<{
  confirm: Confirm | null;
  label: string;
  line: string;
  onPress: () => void;
  /** The confirm's trigger, for focus back on Cancel (`useConfirm`) */
  ref?: Ref<HTMLButtonElement>;
}>) {
  const labelId = useId();
  const lineId = useId();
  // The confirm rises in where the group was, and leaves at once: fading
  // out under the returning group, it would show the warning twice and
  // push the page down until the fade ends (as Skip all's does)
  if (confirm) {
    return (
      <ConfirmRow
        choice={confirm.choice}
        confirm={confirm.label}
        onCancel={confirm.onCancel}
        onConfirm={confirm.onConfirm}
        pending={confirm.pending}
        tone="danger"
      >
        {line}
      </ConfirmRow>
    );
  }
  return (
    <button
      aria-describedby={lineId}
      aria-labelledby={labelId}
      className={TRIGGER}
      onClick={onPress}
      ref={ref}
      type="button"
    >
      <span className="text-[15px]/5.5 font-medium text-danger" id={labelId}>
        {label}
      </span>
      <span className="text-meta text-white/80" id={lineId}>
        {line}
      </span>
    </button>
  );
}
