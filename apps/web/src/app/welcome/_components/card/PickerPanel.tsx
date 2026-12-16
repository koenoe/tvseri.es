import type { ReactNode } from 'react';

/** A picker's quiet note ("Marks it and everything before it."), and the answers' stop note */
export const PICKER_NOTE = 'text-caption text-white/60';

const PICKER_PANEL =
  'flex w-full flex-col gap-4 rounded-16 bg-white/8 p-5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] backdrop-blur-md';

/**
 * The focus card's picker panel (an episode on Watching, a season on
 * Watched): its question and note over the choices. The question takes
 * focus as the panel swaps in (`useStageFocus`), so it is read first and
 * Tab goes on to the choices.
 */
export default function PickerPanel({
  children,
  note,
  title,
}: Readonly<{ children: ReactNode; note: string; title: string }>) {
  return (
    <div className={PICKER_PANEL}>
      <div className="flex flex-col gap-1">
        <h3
          className="text-body-sm font-semibold text-white"
          data-stage-focus=""
          tabIndex={-1}
        >
          {title}
        </h3>
        <p className={PICKER_NOTE}>{note}</p>
      </div>
      {children}
    </div>
  );
}
