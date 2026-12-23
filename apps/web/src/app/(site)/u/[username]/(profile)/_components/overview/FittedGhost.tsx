import type { ReactNode } from 'react';

import { fitGhosts } from './laneGhostRules';
import type { DrawnBlock } from './laneHeights';

/**
 * A placed block's placeholder while a read of its own is under way: what it
 * will draw is known by then, so it is fitted to that, not to the last visit.
 */
export default function FittedGhost({
  block,
  children,
}: Readonly<{ block: DrawnBlock; children: ReactNode }>) {
  const rules = fitGhosts([block], (name) => `[data-fitted=${name}]`);
  return (
    <div data-fitted={block.name}>
      <style>{rules}</style>
      {children}
    </div>
  );
}
