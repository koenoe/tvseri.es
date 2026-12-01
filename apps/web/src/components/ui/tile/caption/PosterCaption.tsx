import type { ReactNode } from 'react';

import cn from '@/lib/cn';
import {
  CAPTION_GAP,
  CAPTION_TITLE_TYPE,
  CAPTION_TONE,
  type CaptionTone,
} from './captionStyles';

/**
 * The text under a poster: the title (one line, ends with an ellipsis), then
 * its meta lines (`CaptionFacts`), 4px apart. Without a `title` it is the
 * meta lines alone. It sits `CAPTION_STACK_GAP` under the poster; the tile
 * around it owns the link and the hover.
 *
 * @example
 * <PosterCaption title={show.title}>
 *   <CaptionFacts facts={[{ glyph: calendarGlyph, text: '2022' }]} />
 * </PosterCaption>
 */
export default function PosterCaption({
  children,
  title,
  tone = 'dark',
  tooltip,
}: Readonly<{
  children?: ReactNode;
  title?: string;
  /** `sheet` on the white search sheet; the dark ground otherwise */
  tone?: CaptionTone;
  /** The full title on hover, for a surface that truncates it */
  tooltip?: string;
}>) {
  const titleClasses = cn(
    'truncate',
    CAPTION_TITLE_TYPE,
    CAPTION_TONE[tone].title,
  );
  return (
    <span className={cn('flex min-w-0 flex-col', CAPTION_GAP)}>
      {title ? (
        <span className={titleClasses} title={tooltip}>
          {title}
        </span>
      ) : null}
      {children}
    </span>
  );
}
