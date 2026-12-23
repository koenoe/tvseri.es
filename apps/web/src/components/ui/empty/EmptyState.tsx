import type { ReactNode } from 'react';

import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

import IconDisc from './IconDisc';

/**
 * A calm status line: the block itself stays, with a hollow dot. `action`:
 * the block's one quiet action (From your circle's Find people).
 */
export default function EmptyState({
  action,
  className,
  glyph,
  line = false,
  sub,
  title,
}: Readonly<{
  action?: ReactNode;
  className?: string;
  glyph: Glyph | ToggleGlyph;
  /**
   * From 1280px, where blocks stand side by side: one line of text, no card
   * and no icon, so a few empty ones don't push what there is to see down
   */
  line?: boolean;
  sub?: ReactNode;
  title: ReactNode;
}>) {
  const classes = cn(
    'flex min-h-[88px] flex-wrap items-center gap-3.5 rounded-12 bg-white/3 px-4 py-3.5 md:flex-nowrap',
    line && 'xl:min-h-0 xl:bg-transparent xl:p-0',
    className,
  );
  const disc = line ? 'xl:hidden' : undefined;
  const text = cn('flex min-w-0 flex-1 flex-col gap-1', line && 'xl:block');
  const heading = cn(
    'text-body-sm font-semibold',
    line && 'xl:mr-2 xl:text-caption',
  );
  return (
    <div className={classes}>
      <IconDisc className={disc} glyph={glyph} />
      <div className={text}>
        <span className={heading}>{title}</span>
        {sub ? <span className="text-caption text-white/60">{sub}</span> : null}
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
