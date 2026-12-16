import type {
  ConnectionCookie,
  ConnectionService,
  ConnectionStorage,
} from '@tvseri.es/schemas';
import { encryptSecret } from '@tvseri.es/utils/sealedSecret';
import { asBrowser, readFailure } from '@/lib/connections/http';
import { READERS } from '@/lib/connections/readers';
import { queueSync, scopeOf } from '@/lib/connections/request';
import {
  getConnection,
  renewConnection,
  saveConnection,
} from '@/lib/db/connections';
import type { SyncScope } from '@/lib/db/connections/sync';
import { stampAppConnected } from '@/lib/db/user';
import { addWatchProvider } from '@/lib/db/user/linkedServices';
import { within } from '@/utils/within';

/** Within the API's 15s, with room to store the result */
const LINK_READ_BUDGET_MS = 11_000;

/** Where a link came from: the extension's code, or the app's own token */
export type LinkVia = 'app' | 'extension';

export type LinkInput = Readonly<{
  cookies: ReadonlyArray<ConnectionCookie>;
  service: ConnectionService;
  storage?: ConnectionStorage;
  /** A manual-sync service's Sync now: the link runs the sync too */
  syncAsked: SyncScope | null;
  userAgent: string | null;
  userId: string;
  via: LinkVia;
  /**
   * Called once the session proved good, before anything is stored; false
   * stores nothing (the extension's code, gone during the read)
   */
  spend: () => Promise<boolean>;
}>;

export type LinkOutcome =
  | Readonly<{ ok: true; profile: string | null }>
  | Readonly<{
      ok: false;
      reason:
        | 'bad-code'
        | 'profile-changed'
        | 'signed-out'
        | 'test-read-failed';
    }>;

/**
 * The one link, whoever asks: one real read through the service's reader
 * proves the session before anything is stored, then the session is stored
 * encrypted for `userId`. The code route (the extension) and the member's
 * own route (the app) differ only in who `userId` is and what `spend` does.
 */
export const linkSession = async ({
  cookies,
  service,
  spend,
  storage,
  syncAsked,
  userAgent,
  userId,
  via,
}: LinkInput): Promise<LinkOutcome> => {
  // Past its budget the test read answers as failed, so the 15s function
  // timeout never cuts the answer off
  const outcome = await within(
    asBrowser(userAgent, () => READERS[service].link(cookies, storage)),
    LINK_READ_BUDGET_MS,
  );
  const read = outcome.timedOut ? readFailure('unavailable') : outcome.value;
  if (!read.ok) {
    // The member only sees "didn't answer the check": this says which way
    console.warn(`[LINK] ${service}: the test read failed (${read.reason})`);
    return {
      ok: false,
      reason: read.reason === 'signed-out' ? 'signed-out' : 'test-read-failed',
    };
  }

  // A Sync now syncs the connection there is, never another profile's
  // history: that's Disconnect and Connect. The code stays for a retry
  const existing = syncAsked ? await getConnection(userId, service) : null;
  if (existing && existing.profileId !== read.profileId) {
    return { ok: false, reason: 'profile-changed' };
  }

  if (!(await spend())) {
    return { ok: false, reason: 'bad-code' };
  }
  const secret = await encryptSecret(userId, service, read.secret);
  const linked = {
    profileId: read.profileId,
    profileName: read.profileName,
    secret,
    // Beside a session handed over for a while: when it runs out
    ...(read.expiresAt !== undefined && { secretExpiresAt: read.expiresAt }),
    service,
    userAgent,
    userId,
  };
  // A Sync now renews the session alone, so the syncs carry on where they
  // got to; anything else is a fresh link
  const renewed =
    existing !== null &&
    linked.secretExpiresAt !== undefined &&
    (await renewConnection({
      ...linked,
      secretExpiresAt: linked.secretExpiresAt,
    }));
  if (!renewed) {
    await saveConnection({
      ...linked,
      createdAt: Date.now(),
      lastSyncedAt: null,
      latestEpisodeTitle: read.latest?.episodeTitle ?? null,
      latestTitle: read.latest?.title ?? null,
      latestWatchedAt: read.latest?.watchedAt ?? null,
      status: 'ok',
      total: read.total,
      via,
    });
    // If it syncs, it's one of the viewer's services: Where to watch
    // should know it. It stays while connected (a save keeps it);
    // Disconnect can take it out. A renewal finds it there already
    await addWatchProvider(userId, READERS[service].watchProvider);
    // Finish setting up is closed for good, a disconnect too
    await stampAppConnected({ id: userId });
  }
  if (syncAsked) {
    // Consistent: the claim holds only while the stored run is the one
    // read. A run under way (busy) reads the new session at its next step
    const connection = await getConnection(userId, service, true);
    if (connection) {
      await queueSync(userId, service, connection, {
        scope: scopeOf(connection, syncAsked),
      });
    }
  }
  return { ok: true, profile: read.profileName };
};
