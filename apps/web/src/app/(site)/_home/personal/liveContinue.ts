import laneCount from '@/lib/home/laneCount';

import { LANE_ROWS } from './continueLayout';

/**
 * Continue watching after this tab's marks. The server sends the count of every
 * show but draws at most eight; the shows that left the drawn list (caught up,
 * stopped) leave the count too. The lane stays while another show is in
 * progress, even when none of them is drawn here any more.
 *
 * The lane is about the shows besides the Up next one: its badge is
 * `laneCount` (the shared rule, which the App API sends the iOS lane too),
 * and it lists `laneRows` of them.
 */
export default function liveContinue(
  /** every show in progress at load */
  serverCount: number,
  serverDrawn: number,
  /** the drawn shows still in progress */
  liveDrawn: number,
): Readonly<{
  count: number;
  hasLane: boolean;
  laneCount: number;
  laneRows: number;
}> {
  const count = serverCount - (serverDrawn - liveDrawn);
  return {
    count,
    hasLane: count > 1,
    laneCount: laneCount(count),
    laneRows: Math.min(LANE_ROWS, Math.max(0, liveDrawn - 1)),
  };
}
