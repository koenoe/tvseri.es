import type { ConnectionService } from '@tvseri.es/schemas';

/**
 * Something that happened to a member and can't wait for their next 9:00 or
 * 18:00. Kept as plain facts; the words are made when it goes out.
 */
export type NotifyEvent =
  | Readonly<{ followerId: string; kind: 'follower' }>
  | Readonly<{
      kind: 'first-sync';
      /** Written by the run, and the series they are of */
      episodes: number;
      seriesIds: ReadonlyArray<number>;
      service: ConnectionService;
    }>
  | Readonly<{
      kind: 'sync-back';
      episodes: number;
      nightly: boolean;
      service: ConnectionService;
      /** The last sync before this one (epoch ms) */
      since: number;
    }>;
