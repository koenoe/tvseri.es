import type { ReactNode } from 'react';

import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

import IconDisc from './IconDisc';

/**
 * A calm status line: the block itself stays, with a hollow dot. `action`:
 * the block's one quiet action (From your circle's Find people);
 * `children`: what sits under the line (Finish setting up's bars).
 */
export default function EmptyState({
  action,
  children,
  className,
  glyph,
  sub,
  title,
}: Readonly<{
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
  glyph: Glyph | ToggleGlyph;
  sub?: ReactNode;
  title: ReactNode;
}>) {
  if (children && action) {
    const gridClasses = cn(
      'grid min-h-[88px] grid-cols-[36px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-3 rounded-12 bg-white/3 px-4 py-3.5 md:grid-cols-[36px_minmax(0,1fr)_auto] md:gap-y-1',
      className,
    );
    return (
      <div className={gridClasses}>
        <div className="md:row-span-2">
          <IconDisc glyph={glyph} />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-body-sm font-semibold">{title}</span>
          {sub ? (
            <span className="text-caption text-white/60">{sub}</span>
          ) : null}
        </div>
        {/* Below md, bars and action share one row aligned with the text; from md, bars sit under the line and action trails */}
        <div className="col-start-2 flex flex-wrap items-center justify-between gap-3 md:contents">
          <div className="md:col-start-2 md:row-start-2">{children}</div>
          <span className="shrink-0 md:col-start-3 md:row-span-2 md:row-start-1 md:self-center">
            {action}
          </span>
        </div>
      </div>
    );
  }
  const classes = cn(
    'flex min-h-[88px] flex-wrap items-center gap-3.5 rounded-12 bg-white/3 px-4 py-3.5 md:flex-nowrap',
    className,
  );
  return (
    <div className={classes}>
      <IconDisc glyph={glyph} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-body-sm font-semibold">{title}</span>
        {sub ? <span className="text-caption text-white/60">{sub}</span> : null}
        {children}
      </div>
      {action ? (
        // Below md the action sits under the text, aligned with it: beside it, the title would wrap
        <span className="shrink-0 max-md:basis-full max-md:pl-[50px]">
          {action}
        </span>
      ) : null}
    </div>
  );
}
