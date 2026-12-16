import * as v from 'valibot';

/**
 * The services a viewer can connect, by the id routes, stored keys and the
 * extension share, in the order every list shows them (the owner's call:
 * the global services first, BBC iPlayer last). Kept apart from
 * ./connections.ts so ./watched.ts can read sync tags without an import
 * cycle.
 */
export const CONNECTION_SERVICES = [
  'netflix',
  'prime',
  'disney',
  'hbomax',
  'paramount',
  'appletv',
  'bbc',
] as const;
export type ConnectionService = (typeof CONNECTION_SERVICES)[number];

export const ConnectionServiceSchema = v.picklist(CONNECTION_SERVICES);

/**
 * A sync tags its episodes `<service>-sync:<id>` in place of an import id, so
 * the card's activity can find them.
 */
export const syncTagPrefix = (service: ConnectionService) =>
  `${service}-sync:` as const;

/** The import id a sync's watched writes carry: a chain's (`StoredSync.chainId`), or a review pick's own */
export const syncTag = (service: ConnectionService, id: string) =>
  `${syncTagPrefix(service)}${id}`;
