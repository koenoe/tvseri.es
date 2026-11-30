import { DISNEY_PLUS_WATCH_PROVIDER } from '@tvseri.es/constants';

import { readFailure } from '@/lib/connections/http';
import { createPacer, pauseMs } from '@/lib/connections/pace';
import {
  FULL_SWEEP,
  type HistoryEntry,
  openFailure,
  type ServiceReader,
} from '@/lib/connections/reader';
import { sweptPages } from '@/lib/connections/sweptPages';

import { LABEL, readProfile, refresh } from './client';
import { sweep } from './sweep';

/**
 * Disney+ for the sync. The session lives in the site's storage, not in
 * cookies: the extension hands over its refresh token and the profile it was
 * minted for, and the newest refresh token is the stored secret.
 *
 * There is no list of plays: the history is the market's catalogue asked
 * about (./sweep.ts), every title or a member's candidates as the plan
 * says, newest first. Page 0 of a step first makes sure the
 * catalogue is listed (a step that lists hands over to a fresh one,
 * `walking`), then reads every title's state once, paged as HBO Max's are
 * (../connections/sweptPages.ts).
 */

/** Entries a page: the sync writes and checkpoints a page at a time */
const PAGE_ENTRIES = 50;

/** About one request a second */
const aboutASecond = () => pauseMs(800, 400);

export const disneyReader: ServiceReader = {
  label: LABEL,
  link: async (_cookies, storage) => {
    if (!storage) {
      return readFailure('signed-out');
    }
    const refreshed = await refresh(storage.refreshToken);
    if (!refreshed.ok) {
      return refreshed;
    }
    const profile = await readProfile(refreshed.session);
    if (!profile.ok) {
      return profile;
    }
    // The site's storage changed between the extension's reads: link again
    if (profile.id !== storage.profileId) {
      return readFailure('read-failed');
    }
    return {
      // Reading any play needs the market's catalogue: the first sync's job
      latest: null,
      ok: true,
      profileId: profile.id,
      profileName: profile.name,
      secret: refreshed.refreshToken,
      total: null,
    };
  },
  open: async (secret, profileId, plan = FULL_SWEEP) => {
    const refreshed = await refresh(secret);
    if (!refreshed.ok) {
      return refreshed;
    }
    const profile = await readProfile(refreshed.session);
    if (!profile.ok) {
      return openFailure(profile, secret, refreshed.refreshToken);
    }
    // Tokens are minted per profile: another one's plays would be synced as
    // this member's
    if (profile.id !== profileId) {
      return openFailure(
        readFailure('profile-changed'),
        secret,
        refreshed.refreshToken,
      );
    }
    const { session } = refreshed;
    const pace = createPacer(undefined, undefined, aboutASecond);
    return {
      ok: true,
      session: {
        readPage: sweptPages<HistoryEntry>({
          // The sweep's entries are the page's: nothing left to name
          entriesOf: async (entries) => ({ entries, ok: true }),
          pageSize: PAGE_ENTRIES,
          sweep: (hasTime) =>
            sweep({ hasTime, pace, plan, profileId, session }),
        }),
        // Each open mints a new one; the sync stores it
        secret: refreshed.refreshToken,
      },
    };
  },
  watchProvider: DISNEY_PLUS_WATCH_PROVIDER,
};
