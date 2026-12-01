import type { ReactNode } from 'react';

import cn from '@/lib/cn';
import { CAPTION_FACT_GAP, CAPTION_GAP } from './captionStyles';

const BAR = 'h-3 rounded-6';
/** Each default meta bar's width: a typical fact, a shorter second line */
const META_WIDTHS = ['w-1/2', 'w-2/5'] as const;

/**
 * The ghost of a `PosterCaption`: the same 20px title row and 20px meta
 * rows, 4px apart, each with a bar in it, so the caption arriving moves
 * nothing. `fill` is the ghost's colour (the block it sits in pulses);
 * `children` are the shapes of the first meta row when it has icons or a
 * badge, else `lines` bars stand for the meta lines. `title={false}` for a
 * caption that is meta lines alone.
 */
export default function CaptionGhost({
  children,
  fill,
  lines = 1,
  title = true,
}: Readonly<{
  children?: ReactNode;
  fill: string;
  lines?: number;
  title?: boolean;
}>) {
  const bar = cn(BAR, fill);
  const titleBar = cn(bar, 'w-4/5');
  const row = cn('flex h-5 items-center overflow-hidden', CAPTION_FACT_GAP);
  return (
    <span className={cn('flex flex-col', CAPTION_GAP)}>
      {title ? (
        <span className="flex h-5 items-center">
          <span className={titleBar} />
        </span>
      ) : null}
      {children ? (
        <span className={row}>{children}</span>
      ) : (
        Array.from({ length: lines }, (_, index) => (
          <span className="flex h-5 items-center" key={index}>
            <span className={cn(bar, META_WIDTHS[index] ?? 'w-2/5')} />
          </span>
        ))
      )}
    </span>
  );
}
