import type { ConnectionService } from '@tvseri.es/schemas';
import {
  connectionServiceOf,
  isPlexProvider,
  pickedServiceOf,
} from '@tvseri.es/utils';
import type { PassDot } from '@/lib/connections/appState';

/**
 * What a row can link to in Connected apps: a service that can sync, or the
 * media server (TMDB's Plex row). Linked, neither can be removed from Your
 * services: × beside ↗ on Plex's row alone read as a mistake (owner, 19 Dec).
 */
export type RowSyncKey = ConnectionService | 'plex';

/**
 * What a row links to in Connected apps: its service, or the media server for
 * TMDB's Plex. A plan of a service (Netflix with Ads) is its own pick: a
 * plain row, as the API lets a save remove it while the service syncs
 */
export const rowSyncKeyOf = (
  provider: Readonly<{ id: number; name: string }>,
): RowSyncKey | null => {
  const service = pickedServiceOf(provider);
  if (service) {
    return service;
  }
  return isPlexProvider(provider) ? 'plex' : null;
};

/**
 * Whether Where to watch can show a row's service in the region, from the
 * region's services: Netflix under its plan with ads too. Plex's row is the
 * member's own pick: it needs no region to show it
 */
export function regionShowsRow(
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
): (service: RowSyncKey) => boolean {
  const listed = new Set(providers.map(connectionServiceOf));
  return (service) => service === 'plex' || listed.has(service);
}

/** The row's actions, named for a screen reader and speech input alike */
export const ROW_SYNC_WORDS = {
  /** The plug's words, while the service isn't linked */
  connect: 'Connect to sync',
  /** ↗ to its card, while linked */
  manage: (name: string) => `Manage ${name} in Connected apps`,
} as const;

/**
 * The note under the list: why a connected service has no ×, said before
 * anyone looks for one; the last words link to Connected apps
 */
export const SYNCED_NOTE = {
  lead: 'Connected services stay in your list while they sync. To remove one, disconnect it in',
  link: 'connected apps',
} as const;

/** A list shows the note while any of its services can sync, Plex too */
export const showsSyncedNote = (
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
): boolean => providers.some((provider) => rowSyncKeyOf(provider) !== null);

/**
 * A connectable service's line in Your services, read on the server from the
 * statuses Connected apps' passes read (small, so it crosses to the client
 * whole): linked, with its pass's status (the dot, the words, `at` worded by
 * the browser in its own zone, then `after`), or not linked yet. `problem`:
 * something for the member to fix (signed out, a run that stopped, a refused
 * URL), the line in the warning red
 */
export type RowSyncFact =
  | Readonly<{ linked: false }>
  | Readonly<{
      after: string;
      at: number | null;
      dot: PassDot;
      linked: true;
      problem: boolean;
      text: string;
    }>;

export type RowSyncFacts = Readonly<Partial<Record<RowSyncKey, RowSyncFact>>>;

export type LinkedFact = Extract<RowSyncFact, Readonly<{ linked: true }>>;

/**
 * A linked service's line where it stands: one Where to watch can't show in
 * the region (BBC iPlayer in the Netherlands) still syncs, and says why it
 * shows nothing after its words (`tail`, after the moment); a problem keeps
 * its own words, as that's what to act on. `place`: the country as a
 * sentence says it ("the Netherlands").
 */
export function rowSyncLine(
  { after, at, dot, problem, text }: LinkedFact,
  inRegion: boolean,
  place: string,
): Readonly<{
  at: number | null;
  dot: PassDot;
  problem: boolean;
  tail: string;
  text: string;
}> {
  const tail =
    inRegion || problem
      ? after
      : `${after} · not on Where to watch in ${place}`;
  return { at, dot, problem, tail, text };
}
