import type { ReactNode } from 'react';

import Icon from '@/components/ui/icon/Icon';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

/**
 * The label's look, the same in every block: the overline
 * in capitals, grey like its icon, the icon 8px before it. `className` is
 * the label's place in its block, never another look
 */
const MOMENT_LABEL =
  'flex min-w-0 items-center gap-2 text-overline text-white/60 uppercase';

/**
 * A moment's heading inside its block: an icon and the moment's name,
 * where each block puts it (inside its card or as its first line) instead of
 * a title above the block.
 * It is the block's only heading, so it is an h2 like the rows' titles. The
 * same kicker heads a panel that has a heading of its own above it (the
 * Connected apps card's Last watched) as a `span`.
 */
export default function MomentLabel({
  as: Tag = 'h2',
  children,
  className,
  glyph,
  id,
  title,
}: Readonly<{
  /** `span` where the place already has its heading */
  as?: 'h2' | 'span';
  /** after the words: a placeholder's bar where the name still to come goes */
  children?: ReactNode;
  /** its place in the row it heads */
  className?: string;
  glyph: Glyph | ToggleGlyph;
  id?: string;
  title: string;
}>) {
  const classes = cn(MOMENT_LABEL, className);
  return (
    <Tag className={classes} id={id}>
      <Icon className="size-[15px] shrink-0" glyph={glyph} size={16} />
      <span className="truncate">{title}</span>
      {children}
    </Tag>
  );
}
