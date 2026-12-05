/**
 * Apart from `lib/circleSnapshot`, so account deletion can remove the snapshot
 * without its reads (and their links).
 */
export const circleSnapshotKey = (userId: string) =>
  `circle-snapshot:${userId}`;
