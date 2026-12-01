'use client';

import { plural } from '@tvseri.es/utils';
import BarTip from '@/components/ui/chart/BarTip';
import ChartTable from '@/components/ui/chart/ChartTable';
import cn from '@/lib/cn';
import { barHeightRatio, peakIndex } from './model';

/**
 * A row of bars: each as tall as its share of the highest, at
 * least 2px, the peak white, hovering one whitens it and shows its tooltip
 * (mouse only: the bars are hidden from assistive tech and a visually hidden
 * table stands in for them). The height is `--bar-h` (set per breakpoint by
 * the caller). Drawn here from the counts: drawn on the server, each bar and
 * its tooltip were written twice, as HTML and again in the page's payload.
 */
export default function Bars({
  className,
  label,
  tips,
  values,
}: Readonly<{
  className: string;
  label: string;
  /** Each bar's tooltip, in order */
  tips: ReadonlyArray<string>;
  values: ReadonlyArray<number>;
}>) {
  const max = Math.max(0, ...values);
  const peak = peakIndex(values);
  const rows = values.map((episodes, index) => ({
    episodes,
    label: tips[index] ?? '',
  }));
  const barsClass = cn('tip-group flex items-end', className);
  return (
    <>
      <ChartTable caption={label} rows={rows} />
      <div aria-hidden className={barsClass}>
        {values.map((value, index) => {
          const isPeak = index === peak;
          const ratio = barHeightRatio(value, max);
          const barTip = tips[index] ?? '';
          return (
            <Bar
              episodes={value}
              key={index}
              peak={isPeak}
              ratio={ratio}
              tip={barTip}
            />
          );
        })}
      </div>
    </>
  );
}

function Bar({
  episodes,
  peak,
  ratio,
  tip,
}: Readonly<{
  episodes: number;
  peak: boolean;
  ratio: number;
  tip: string;
}>) {
  const style = {
    height: `max(2px, round(calc(var(--bar-h) * ${ratio}), 1px))`,
  };
  const fill = peak ? 'bg-white' : 'bg-white/22';
  const barClass = cn(
    'block w-full rounded-2 [transition:background-color_.12s] group-hover/bar:bg-white',
    fill,
  );
  const count = plural(episodes, 'episode');
  return (
    <span className="group/bar relative flex h-full min-w-0 flex-1 items-end justify-center">
      <i className={barClass} style={style} />
      <BarTip title={count}>{tip}</BarTip>
    </span>
  );
}
