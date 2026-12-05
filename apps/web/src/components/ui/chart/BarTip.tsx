import type { ReactNode } from 'react';

/** Where a place hangs the tip: its offset from the bar and its stacking */
export type BarTipLayout = Readonly<{ place: string }>;

/** Over the bar's middle (Stats' charts) */
const CENTRED: BarTipLayout = { place: 'left-1/2 z-30 -translate-x-1/2' };

/**
 * The dark tooltip over a bar: shown while its `group/bar`
 * parent is hovered or keyboard-focused, fading in as it appears. The
 * chart's bars sit in a `tip-group`: the first tip waits a moment, the next
 * bar's opens at once (globals.css). CSS only; the parent carries the `aria-label` (the tip is
 * hidden from assistive tech).
 *
 * @example
 * <div className="tip-group flex …">
 *   <span aria-label="Jan 6 – Jan 12: 13 episodes" className="group/bar relative …" tabIndex={0}>
 *     <BarTip title="13 episodes">Jan 6 – Jan 12</BarTip>
 *   </span>
 * </div>
 */
export default function BarTip({
  children,
  layout = CENTRED,
  title,
}: Readonly<{
  children: ReactNode;
  layout?: BarTipLayout;
  title: ReactNode;
}>) {
  // `bar-tip` (globals.css): a chart has a tip per bar, so the look is one
  // class rather than the whole list in every bar
  const classes = `bar-tip ${layout.place}`;
  return (
    <span aria-hidden className={classes}>
      <b className="font-medium text-white">{title}</b>
      <span>{children}</span>
    </span>
  );
}
