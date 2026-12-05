import type { ReactNode } from 'react';

import Icon from '@/components/ui/icon/Icon';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

export const FACTS = 'flex flex-col gap-2 text-body-sm text-white/80 lg:gap-3';

/**
 * Beside the text's first line (its box is the 24px line), so a fact that wraps
 * keeps the icon at the top rather than between its lines
 */
export default function Fact({
  children,
  className,
  icon,
}: Readonly<{
  children: ReactNode;
  className?: string;
  icon: Glyph | ToggleGlyph;
}>) {
  const classes = cn('flex min-w-0 items-start gap-2 lg:gap-2.5', className);
  return (
    <span className={classes}>
      <span className="flex h-6 shrink-0 items-center">
        <Icon className="max-lg:size-[13px]" glyph={icon} size={15} />
      </span>
      <span className="min-w-0">{children}</span>
    </span>
  );
}
