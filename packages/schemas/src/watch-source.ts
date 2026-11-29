import * as v from 'valibot';

import {
  CONNECTION_SERVICES,
  type ConnectionService,
  syncTagPrefix,
} from './connection-service';

/**
 * Where a watched episode came from: a connected service's sync, a Plex
 * scrobble, a CSV import, or a mark made here. Stored on every write since
 * History sources shipped (`WatchedItem.source`); older records get theirs
 * from `watchSourceOf`, or none.
 */

/** A sync's source: `<service>-sync`, one per connectable service */
export type SyncSource = `${ConnectionService}-sync`;

export type WatchSource = SyncSource | 'plex' | 'csv' | 'here';

/** A service's sync source */
const syncSourceOf = (service: ConnectionService): SyncSource =>
  `${service}-sync`;

/**
 * Every source, in the order Came from lists them: the services in
 * `CONNECTION_SERVICES` order, then Plex, an imported CSV, marked here
 */
export const WATCH_SOURCES: ReadonlyArray<WatchSource> = [
  ...CONNECTION_SERVICES.map(syncSourceOf),
  'plex',
  'csv',
  'here',
];

export const WatchSourceSchema = v.picklist(WATCH_SOURCES);

/**
 * `GET /user/:id/watched/sources`: the Came from list's counts, for the
 * owner and members alike. Regular episodes, undated ones too: the
 * population of the header's count (`/watched/count`), so `unknown` is what
 * "N older marks have no source to show" says. Kept by the watched stream,
 * healed nightly, so a moment's drift is possible.
 */
export type WatchSourceCounts = Readonly<{
  /** Every source, 0 included */
  sources: Readonly<Record<WatchSource, number>>;
  /** Older marks nothing names (`watchSourceOf` is undefined) */
  unknown: number;
}>;

/** The service a sync source came from; null for Plex, CSV and here */
export const serviceOfSource = (
  source: WatchSource,
): ConnectionService | null =>
  CONNECTION_SERVICES.find((service) => syncSourceOf(service) === source) ??
  null;

/**
 * An import's id as a request names it: the API mints a UUID per import
 * (`POST /me/imports`), so anything else is refused before it is looked up.
 */
export const ImportIdSchema = v.pipe(v.string(), v.uuid());

/** The service whose sync tag (`<service>-sync:<id>`) this is, or null */
const serviceOfSyncTag = (tag: string): ConnectionService | null =>
  CONNECTION_SERVICES.find((service) => {
    const prefix = syncTagPrefix(service);
    return (
      tag.startsWith(prefix) && v.is(ImportIdSchema, tag.slice(prefix.length))
    );
  }) ?? null;

/**
 * Whether an import id is a sync's tag (`<service>-sync:<id>`, any service):
 * a sync's writes carry one in place of an import id.
 */
export const isSyncTag = (tag: string): boolean =>
  serviceOfSyncTag(tag) !== null;

/**
 * What every Plex scrobble has written as its provider (`PLEX_WATCH_PROVIDER`
 * in @tvseri.es/constants, which the API checks against this)
 */
export const PLEX_PROVIDER_NAME = 'Plex';

/** The fields of a watched record that say where it came from */
export type WatchSourceFields = Readonly<{
  /** Stored on every write since History sources shipped */
  source?: unknown;
  importId?: string | null;
  watchProviderName?: string | null;
}>;

/**
 * The source a record shows: its stored `source`; for an older record, a
 * sync tag names its sync, an import id is a CSV import, and Plex as the
 * provider with no import id is a Plex scrobble (a hand mark of a show on
 * Plex's free channel reads as Plex too: rare, accepted). Anything else is
 * unknown (undefined), never `here`: a hand mark and an import from before
 * import ids look alike. The provider never names a sync: a hand mark with
 * Netflix as your service says Netflix too.
 */
export const watchSourceOf = ({
  importId,
  source,
  watchProviderName,
}: WatchSourceFields): WatchSource | undefined => {
  if (v.is(WatchSourceSchema, source)) {
    return source;
  }
  if (importId) {
    const service = serviceOfSyncTag(importId);
    if (service) {
      return syncSourceOf(service);
    }
    return v.is(ImportIdSchema, importId) ? 'csv' : undefined;
  }
  return watchProviderName === PLEX_PROVIDER_NAME ? 'plex' : undefined;
};
