/** Apart so the connection, its sync runs and its review list don't import one another */

import type { ConnectionService } from '@tvseri.es/schemas';

/** The partition holding a user's connections, review lists and live-code pointer */
export const connectionsPk = (userId: string) => `USER#${userId}`;
/** Every connection's sort key starts with this: `SERVICE#{service}` */
export const SERVICE_PREFIX = 'SERVICE#';
const connectionSk = (service: ConnectionService) =>
  `${SERVICE_PREFIX}${service}`;
export const connectionKey = (userId: string, service: ConnectionService) => ({
  pk: connectionsPk(userId),
  sk: connectionSk(service),
});

/**
 * A connection's sync run, beside it: `SYNC#{service}`, a small item, so a
 * checkpoint per history page never rewrites the sealed session (sorts after
 * `SERVICE#`, so `linkedServices`' prefix never reads it)
 */
export const syncKey = (userId: string, service: ConnectionService) => ({
  pk: connectionsPk(userId),
  sk: `SYNC#${service}`,
});

/** An open review entry: `UNRESOLVED#{service}#{id}` */
export const openPrefix = (service: ConnectionService) =>
  `UNRESOLVED#${service}#`;
/** A resolved or dismissed entry's marker: `CLOSED#{service}#{id}` */
export const closedPrefix = (service: ConnectionService) =>
  `CLOSED#${service}#`;
export const countSk = (service: ConnectionService) =>
  `UNRESOLVEDCOUNT#${service}`;
/** Where a disconnected service's sync got to, so linking again carries on */
export const resumeSk = (service: ConnectionService) => `RESUME#${service}`;
/** A remembered wrong match: `NOTMATCH#{service}#{title key}#{seriesId}` */
export const notMatchPrefix = (service: ConnectionService) =>
  `NOTMATCH#${service}#`;
/** The service's titles a sync matched to one show: `MATCHED#{service}#{seriesId}` */
export const matchedSk = (service: ConnectionService, seriesId: number) =>
  `MATCHED#${service}#${seriesId}`;
