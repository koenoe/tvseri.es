import type { ReactNode } from 'react';

/** The bar: its fill and corners */
const FRAME =
  'flex h-14 items-center bg-black/22 max-md:h-[58px] max-md:rounded-14 md:rounded-18 md:p-2.5';

/**
 * The tabs' row; positioned, so a tab's offsetLeft is its own. On a phone
 * it is the size container the open tab's width is measured against
 * (`tabParts`).
 */
const ROW =
  'relative flex h-full w-full min-w-0 items-center max-md:@container max-md:p-1 md:gap-1 md:overflow-x-auto md:[scrollbar-width:none]';

/**
 * The bar behind the tabs. Desktop: 56px, 10px padding, 18px corners
 * (the pills' 8 plus the padding), the pills in a row. Phone: 58px tall
 * with or without the tabs (the skeleton is the same box), 4px padding,
 * 14px corners; the six tabs share the width, no sideways scroll.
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
