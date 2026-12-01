import type { ReactNode } from 'react';

/** A day's square and the gap after it on the desktop heatmap */
export const CELL = 11;
export const GAP = 3;
export const PITCH = CELL + GAP;

/**
 * The desktop heatmap's frame, shared by the block and its skeleton: a row
 * that scrolls sideways where the column is narrower than the year (a
 * classic scrollbar then takes its room under both), the month row over the
 * week columns, the weekday column beside the drawing.
 */
export default function YearFrame({
  columns,
  drawing,
  months,
  weekdays,
}: Readonly<{
  columns: number;
  drawing: ReactNode;
  months: ReactNode;
  weekdays: ReactNode;
}>) {
  const monthsStyle = { width: columns * PITCH };
  return (
    <div className="flex flex-col gap-2 overflow-x-auto overflow-y-hidden max-md:hidden [&_svg]:block">
      <div className="flex w-max gap-2.5">
        <span className="w-7 shrink-0" />
        <div
          className="relative h-[18px] text-caption text-white/60"
          style={monthsStyle}
        >
          {months}
        </div>
      </div>
      <div className="flex w-max gap-2.5">
        <div className="grid w-7 shrink-0 grid-rows-[repeat(7,11px)] gap-[3px] text-caption leading-5 text-white/60">
          {weekdays}
        </div>
        {drawing}
      </div>
    </div>
  );
}
