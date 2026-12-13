import type { UpNextItem } from '@tvseri.es/schemas';
import RollingCount from '@/components/motion/RollingCount';
import Dot from '@/components/ui/lane/Dot';
import Lane from '@/components/ui/lane/Lane';
import { HOME_LANE } from '@/components/ui/lane/laneLooks';

import {
  LANE_BODY,
  LANE_HEIGHT,
  LANE_ROW_PHONE_HIDDEN,
  LANE_ROWS,
  LANE_TITLE_TEXT,
} from './continueLayout';
import InProgressRow from './InProgressRow';

const DOT = <Dot tone="cyan" />;

/**
 * The In progress lane beside the Up next tile: the shows after the first (none
 * when marks here left only the first drawn: the count still says how many
 * remain, and the next load draws them). It is only as tall as its rows.
 */
export default function InProgressLane({
  count,
  items,
  now,
}: Readonly<{
  /** the shows in progress besides the Up next one, the ones not drawn too */
  count: number;
  items: ReadonlyArray<UpNextItem>;
  now?: number;
}>) {
  const rows = items.slice(1, 1 + LANE_ROWS);
  // it rolls as marks here move it, as the profile's counts do
  const pill = <RollingCount value={count} />;
  return (
    <Lane
      className={LANE_HEIGHT}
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
              now={now}
            />
          );
        })}
      </div>
    </Lane>
  );
}
