import { ViewTransition } from 'react';
import BarTip, { type BarTipLayout } from '@/components/ui/chart/BarTip';
import ChartTable from '@/components/ui/chart/ChartTable';
import cn from '@/lib/cn';

import { YEAR_WEEKS_SHARE, yearWeeksName } from '../../../../_lib/yearWeeks';
import type { YearBar } from './yearBars';

/** Tooltips on the first and last bars hang inward so they never leave the viewport */
const EDGE = 3;

const TIP_START: BarTipLayout = { place: 'left-0 z-5' };
const TIP_END: BarTipLayout = { place: 'right-0 z-5' };
const TIP_MIDDLE: BarTipLayout = { place: 'left-1/2 z-5 -translate-x-1/2' };

const tipPlace = (index: number, total: number) => {
  if (index < EDGE) {
    return TIP_START;
  }
  if (index >= total - EDGE) {
    return TIP_END;
  }
  return TIP_MIDDLE;
};

function Bar({
  bar,
  index,
  total,
}: Readonly<{ bar: YearBar; index: number; total: number }>) {
  const fillClass = cn(
    'block w-full rounded-2 transition-colors group-hover/bar:bg-white',
    bar.current ? 'bg-cyan' : 'bg-white/22',
  );
  const tip = tipPlace(index, total);
  const style = { height: bar.height };
  return (
    <span className="group/bar relative flex flex-1 cursor-default items-end">
      <span className={fillClass} style={style} />
      <BarTip layout={tip} title={bar.count}>
        {bar.label}
      </BarTip>
    </span>
  );
}

/** The chart's row and one week's slot (the placeholder's bars use the same) */
export const WEEK_BARS = 'flex h-14 items-stretch gap-0.5';
export const WEEK_SLOT = 'flex flex-1 items-end';

/** The bars' tips: the first waits, the next opens at once */
const BARS = cn(WEEK_BARS, 'tip-group');

/** An empty year's 4px stub, this week cyan */
const STUB = 'block h-1 w-full rounded-2';
const STUB_CURRENT = `${STUB} bg-cyan`;
const STUB_OTHER = `${STUB} bg-white/10`;

/**
 * The weekly bars, each showing its week on hover. Screen readers get a
 * hidden table instead (`ChartTable`, as on Stats), not a tab stop per
 * week. `flat` is the empty year: 4px stubs, this week cyan. Following the
 * block's Stats link, the bars grow into the year's week chart
 * (`yearWeeks.ts`).
 */
export default function WeekBars({
  bars,
  flat,
  label,
  year,
}: Readonly<{
  bars: ReadonlyArray<YearBar>;
  flat: boolean;
  label: string;
  year: number;
}>) {
  const name = yearWeeksName(year);
  return (
    <>
      {flat ? null : <ChartTable caption={label} rows={bars} />}
      <ViewTransition default="none" name={name} share={YEAR_WEEKS_SHARE}>
        <div aria-hidden="true" className={BARS}>
          {bars.map((bar, index) =>
            flat ? (
              <span aria-hidden="true" className={WEEK_SLOT} key={bar.label}>
                <span className={bar.current ? STUB_CURRENT : STUB_OTHER} />
              </span>
            ) : (
              <Bar
                bar={bar}
                index={index}
                key={bar.label}
                total={bars.length}
              />
            ),
          )}
        </div>
      </ViewTransition>
    </>
  );
}
