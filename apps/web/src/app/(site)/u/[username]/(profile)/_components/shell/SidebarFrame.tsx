import type { ReactNode } from 'react';
import { STICKY_SIDEBAR_LG } from '@/components/header/belowFloatingHeader';

import { OVERVIEW_SIDEBAR } from './overviewLayout';
import { SIDEBAR_LABEL_ID } from './ProfileIdentity';

// a container, so the handle fits its size to the column (`Handle`)
const FRAME_CLASSES = `@container flex min-w-0 flex-col gap-10 ${STICKY_SIDEBAR_LG} ${OVERVIEW_SIDEBAR}`;

/**
 * Sticks clear of the floating header pill while it shows (the overview's
 * scrolls, `overviewLayout.ts`). Part of the static shell: the identity streams
 * in (and names it), the `@aside` slot below it is the page's own (the
 * overview's blocks, a sub-page's navigator).
 */
export default function SidebarFrame({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <aside aria-labelledby={SIDEBAR_LABEL_ID} className={FRAME_CLASSES}>
      {children}
    </aside>
  );
}
