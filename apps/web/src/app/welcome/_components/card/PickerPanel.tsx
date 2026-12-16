import type { ReactNode } from 'react';

import { PICKER_PANEL } from './surfaces';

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
        <p className="text-caption text-white/60">{note}</p>
      </div>
      {children}
    </div>
  );
}
