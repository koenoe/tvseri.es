/**
 * A viewer's circle snapshot in the Cache table (`lib/circleSnapshot`). On
 * its own, so account deletion can remove it without the snapshot's reads
 * (and their links).
 */
export const circleSnapshotKey = (userId: string) =>
  `circle-snapshot:${userId}`;
