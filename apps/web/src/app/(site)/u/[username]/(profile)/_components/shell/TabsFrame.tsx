import type { ReactNode } from 'react';

const FRAME =
  'flex h-14 items-center bg-black/22 max-md:h-[58px] max-md:rounded-14 md:rounded-18 md:p-2.5';

/**
 * Positioned, so a tab's offsetLeft is its own. The size container the tabs
 * are measured against: the open tab's width on a phone, the tighter pills
 * of a narrow column (`TAB`).
 */
const ROW =
  'relative flex h-full w-full min-w-0 items-center @container max-md:p-1 md:gap-1 md:overflow-x-auto md:[scrollbar-width:none]';

/**
 * Desktop: 18px corners (the pills' 8 plus the padding). Phone: 58px tall with
 * or without the tabs (the skeleton is the same box).
 */
export default function TabsFrame({
  children,
}: Readonly<{ children?: ReactNode }>) {
  return (
    <nav aria-label="Profile" className={FRAME}>
      <div className={ROW}>{children}</div>
    </nav>
  );
}
