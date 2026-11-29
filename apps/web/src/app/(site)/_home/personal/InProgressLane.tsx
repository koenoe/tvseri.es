import type { UpNextItem } from '@tvseri.es/schemas';
import RollingCount from '@/components/motion/RollingCount';
import Dot from '@/components/ui/lane/Dot';
import Lane from '@/components/ui/lane/Lane';
import { HOME_LANE } from '@/components/ui/lane/laneLooks';

import {
  LANE_BODY,
  LANE_ROW_PHONE_HIDDEN,
  LANE_ROWS,
  LANE_TITLE_TEXT,
} from './continueLayout';
import InProgressRow from './InProgressRow';

const DOT = <Dot tone="cyan" />;

/**
 * The In progress lane beside the Up next tile, on the tile's glass: a cyan
 * dot, "In progress" and the count, then the shows after the first (none
 * when marks here left only the first drawn: the count still says how many
 * remain, and the next load draws them), hairlines between them. On the
 * phone it holds the head and one row.
 */
export default function InProgressLane({
  count,
  items,
}: Readonly<{
  /** every show in progress, the ones not drawn too */
  count: number;
  items: ReadonlyArray<UpNextItem>;
}>) {
  const rows = items.slice(1, 1 + LANE_ROWS);
  // it rolls as marks here move it, as the profile's counts do
  const pill = <RollingCount value={count} />;
  return (
    <Lane
      count={pill}
      dot={DOT}
      id="in-progress-title"
      look={HOME_LANE}
      slot="continue-lane"
      title={LANE_TITLE_TEXT}
    >
      <div className={LANE_BODY}>
        {rows.map((item, index) => {
          const phoneHidden = index > 0 ? LANE_ROW_PHONE_HIDDEN : undefined;
          return (
            <InProgressRow
              className={phoneHidden}
              item={item}
              key={item.seriesId}
            />
          );
        })}
      </div>
    </Lane>
  );
}
