import type { ReactNode } from 'react';

import Icon from '@/components/ui/icon/Icon';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

import { LINE, ROW_LINE } from './rowBoxes';

const DETAIL = `${ROW_LINE} text-white/80 ${LINE.watching}`;

/**
 * A person row's last line: a 13px icon (in its `tone`), then the words.
 * The Circle's "◔ Watching Frieren", Your circle's "♡ Likes it".
 */
export default function RowDetail({
  children,
  glyph,
  tone,
}: Readonly<{
  children: ReactNode;
  glyph?: Glyph | ToggleGlyph;
  /** The icon's colour, when not the words' */
  tone?: string;
}>) {
  const iconClass = cn('shrink-0', tone);
  return (
    <div className={DETAIL}>
      {glyph ? <Icon className={iconClass} glyph={glyph} size={13} /> : null}
      {children}
    </div>
  );
}
