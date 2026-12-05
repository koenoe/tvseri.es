import { DISNEY_PLUS_WATCH_PROVIDER } from '@tvseri.es/constants';

import { readFailure } from '@/lib/connections/http';
import { createPacer, pauseMs } from '@/lib/connections/pace';
import type { HistoryEntry, ServiceReader } from '@/lib/connections/reader';
import { sweptPages } from '@/lib/connections/sweptPages';

import { type DisneySession, LABEL, marketOf, readProfile } from './client';
import { type DisneyAccess, fromSecret, toSecret } from './secret';
import { sweep } from './sweep';

/**
 * Disney+ for the sync, a manual-sync service (MANUAL_SYNC_SERVICES): the
 * server can't renew its session, as Disney's token service refuses data
 * centres. At Sync now the extension renews the sign-in in a disneyplus.com
 * tab and hands over the access token it got (a few hours' worth); that
 * token, with its expiry, is the stored secret, and every open reads with
 * it until it runs out.
 *
 * There is no list of plays: the history is the market's catalogue asked
 * about (./sweep.ts), newest first. Page 0 of a step first makes sure the
 * catalogue is listed (a step that lists hands over to a fresh one,
 * `walking`), then reads every title's state once, paged as HBO Max's are
 * (../connections/sweptPages.ts).
 */

/** Entries a page: the sync writes and checkpoints a page at a time */
const PAGE_ENTRIES = 50;

/** About one request a second */
const aboutASecond = () => pauseMs(800, 400);

/** As long as Disney+ makes a token live (`expiresIn`, 14,400 seconds) */
const TOKEN_LIFE_MS = 4 * 60 * 60_000;

/** A token with less left than this reads as run out: a step would outlive it */
const LEAST_LEFT_MS = 5 * 60_000;

const usable = (expiresAt: number, now = Date.now()) =>
  expiresAt - now >= LEAST_LEFT_MS;

/**
 * When the token runs out: its own `exp` (a JWT's, in seconds; unverified,
 * as it's only our own deadline), else a token's whole life from now, and
 * never further off than that. Never the browser's clock
 */
const expiryOf = (accessToken: string, now = Date.now()): number => {
  const latest = now + TOKEN_LIFE_MS;
  try {
    const part = accessToken.split('.')[1] ?? '';
    const exp: unknown = JSON.parse(
      Buffer.from(part, 'base64url').toString('utf8'),
    ).exp;
    return typeof exp === 'number' ? Math.min(exp * 1000, latest) : latest;
  } catch {
    return latest;
  }
};

const sessionOf = ({ accessToken, country, kids }: DisneyAccess) =>
  ({ accessToken, kids, market: marketOf(country) }) satisfies DisneySession;

export const disneyReader: ServiceReader = {
  label: LABEL,
  link: async (_cookies, storage) => {
    if (!storage) {
      return readFailure('signed-out');
    }
    const access: DisneyAccess = {
      accessToken: storage.accessToken,
      country: storage.country,
      expiresAt: expiryOf(storage.accessToken),
      kids: storage.kids,
    };
    if (!usable(access.expiresAt)) {
      return readFailure('signed-out');
    }
    const profile = await readProfile(sessionOf(access));
    if (!profile.ok) {
      // A token refused on the spot is Disney's word on the session
      return profile.reason === 'expired' ? readFailure('signed-out') : profile;
    }
    // The site's storage changed between the extension's reads: link again
    if (profile.id !== storage.profileId) {
      return readFailure('read-failed');
    }
    return {
      expiresAt: access.expiresAt,
      // Reading any play needs the market's catalogue: the first sync's job
      latest: null,
      ok: true,
      profileId: profile.id,
      profileName: profile.name,
      secret: toSecret(access),
      total: null,
    };
  },
  open: async (secret, profileId) => {
    // A secret it can't read is run out too: only a Sync now hands over another
    const access = fromSecret(secret);
    if (!access || !usable(access.expiresAt)) {
      return readFailure('expired');
    }
    const session = sessionOf(access);
    const profile = await readProfile(session);
    if (!profile.ok) {
      return profile;
    }
    // Tokens are minted per profile: another one's plays would be synced as
    // this member's
    if (profile.id !== profileId) {
      return readFailure('profile-changed');
    }
    const pace = createPacer(undefined, undefined, aboutASecond);
    return {
      ok: true,
      session: {
        readPage: sweptPages<HistoryEntry>({
          // The sweep's entries are the page's: nothing left to name
          entriesOf: async (entries) => ({ entries, ok: true }),
          pageSize: PAGE_ENTRIES,
          sweep: (hasTime) => sweep({ hasTime, pace, profileId, session }),
        }),
        secret,
      },
    };
  },
  watchProvider: DISNEY_PLUS_WATCH_PROVIDER,
};
