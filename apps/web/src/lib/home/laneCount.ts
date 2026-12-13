/**
 * The In progress lane's badge: every series in progress after the one the
 * Up next card shows, however few rows the lane draws (owner, 12 Dec: "In
 * progress 3" over one row, with three in progress). The web's lane
 * (`liveContinue`) and the App API's answer (`continueWatching.laneCount`,
 * which the iOS lane shows) both read it.
 */
export default function laneCount(inProgress: number): number {
  return Math.max(0, inProgress - 1);
}
