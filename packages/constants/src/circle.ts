/**
 * How long the API keeps a viewer's circle snapshot (the people they follow,
 * ranked by taste, and the union of their show ids), in seconds. A follow
 * or unfollow clears it at once; the web's circle hint is fetched again once
 * it is older than this, so the two go stale together.
 */
export const CIRCLE_SNAPSHOT_TTL = 4 * 60 * 60;
