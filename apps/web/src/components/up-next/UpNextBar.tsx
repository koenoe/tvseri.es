import type { ReactNode } from 'react';

import Badge from '@/components/ui/button/Badge';
import { BAR_GLASS } from '@/components/ui/glass/glass';
import cn from '@/lib/cn';

import { UP_NEXT_BAR, UP_NEXT_EPISODE } from './upNextLayout';

const BAR = cn(UP_NEXT_BAR, BAR_GLASS);

/**
 * The card's glass bar: the episode code and title, then `children`: the
 * progress, or a pick's "Not started" line.
 */
export default function UpNextBar({
  children,
  code,
  title,
}: Readonly<{
  children: ReactNode;
  code: string;
  title: string;
}>) {
  return (
    <div className={BAR}>
      <span className={UP_NEXT_EPISODE}>
        <Badge className="shrink-0" variant="code">
          {code}
        </Badge>
        <span className="min-w-0 truncate text-title-3 text-white">
          {title}
        </span>
      </span>
      {children}
    </div>
  );
}
