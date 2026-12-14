import { SEGMENT_CLASS } from '@/components/ui/progress/Segments';
import cn from '@/lib/cn';

/**
 * Finish setting up's row, shared by the row (`SetupRow`) and its
 * placeholder (`SetupRowGhost`), so the ghosts sit where the row lands. A
 * plain module: the server-rendered placeholder reads these as strings.
 */

/** The five bars under the line: the progress segments' look, at a fixed width */
export const SETUP_BARS = 'flex w-32 gap-1 md:pt-1';
export const SETUP_BAR = SEGMENT_CLASS;

/** The row as a `data-slot`/`data-placeholder` name (`e2e` parity) */
export const SETUP_SLOT = 'setup';

/** Its line: one caption line, the count's digits even */
export const SETUP_LINE = 'tabular-nums';

export const setupBar = (done: boolean) =>
  cn(SETUP_BAR, done ? 'bg-white' : 'bg-white/14');
