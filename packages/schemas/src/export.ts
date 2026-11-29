import type { ConnectionService } from './connection-service';
import type { CONNECTION_STATUSES, ConnectionUnresolved } from './connections';
import type { SeriesPrefs } from './series-prefs';
import type { User } from './user';
import type { ExportedWatchedItem } from './watched';

export type ExportedListItem = Readonly<{
  /** When it was added (epoch ms) */
  addedAt: number;
  id: number;
  title: string;
}>;

export type ExportedPerson = Readonly<{ id: string; username: string }>;

/** A linked streaming service: what the card shows, never its session */
export type ExportedConnection = Readonly<{
  lastSyncedAt: string | null;
  linkedAt: string;
  profileName: string | null;
  service: ConnectionService;
  status: (typeof CONNECTION_STATUSES)[number];
  /** The newest watch date a sync read */
  syncedThrough: string | null;
}>;

/**
 * A review-list entry. A closed one is only a marker that it was settled
 * (`resolved`: written; `dismissed`: skipped): its row and kind are gone.
 */
export type ExportedReviewEntry = Readonly<{
  closedAt: string | null;
  /** The service's id for the play */
  key: string;
  kind: ConnectionUnresolved['kind'] | null;
  row: ConnectionUnresolved['row'] | null;
  service: ConnectionService;
  state: 'dismissed' | 'open' | 'resolved';
  watchedAt: string | null;
}>;

/**
 * `GET /me/export/everything.json`: everything stored about the viewer, minus
 * internal fields (role, version, activity) and secrets: a Plex link is only
 * said to exist, its token is never included, and a streaming connection
 * never carries its session or a sync's cursor.
 */
export type ExportEverything = Readonly<{
  connections: Readonly<{
    /** Disconnected services: how far their sync got, kept for a link from the same profile */
    disconnected: ReadonlyArray<
      Readonly<{ service: ConnectionService; syncedThrough: string | null }>
    >;
    plex: boolean;
    streaming: ReadonlyArray<ExportedConnection>;
  }>;
  exportedAt: string;
  followers: ReadonlyArray<ExportedPerson>;
  following: ReadonlyArray<ExportedPerson>;
  /** By list: FAVORITES, WATCHLIST, WATCHED, IN_PROGRESS... */
  lists: Readonly<Record<string, ReadonlyArray<ExportedListItem>>>;
  prefs: ReadonlyArray<Readonly<{ seriesId: number }> & SeriesPrefs>;
  profile: Omit<User, 'role' | 'version'>;
  /** The streaming sync's review list, open entries and closed markers */
  reviewList: ReadonlyArray<ExportedReviewEntry>;
  watched: ReadonlyArray<ExportedWatchedItem>;
}>;
