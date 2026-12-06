/** The id of Watching's Status slot on the title row */
export const WATCHING_STATUS_SLOT = 'watching-status';

/**
 * Where Watching's Status lands (`WatchingStatus` renders into it): on the
 * title row, after the count, a pill shorter than the title's line, so the
 * row's height is the same with it or without it
 */
export default function WatchingStatusSlot() {
  return <span className="contents" id={WATCHING_STATUS_SLOT} />;
}
