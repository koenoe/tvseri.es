import { DISNEY_PLUS_WATCH_PROVIDER } from '@tvseri.es/constants';

import { readFailure } from '@/lib/connections/http';
import { createPacer } from '@/lib/connections/pace';
import type {
  PageRead,
  ReadFailure,
  ServiceReader,
} from '@/lib/connections/reader';

import { LABEL, readProfile, refresh } from './client';
import { type Swept, sweep } from './sweep';

/**
 * Disney+ for the sync. The session lives in the site's storage, not in
 * cookies: the extension hands over its refresh token and the profile it was
 * minted for, and the newest refresh token is the stored secret.
 *
 * There is no list of plays: the history is the market's catalogue asked
 * about (./sweep.ts), newest first. Page 0 of a step first makes sure the
 * catalogue is listed (a step that lists hands over to a fresh one,
 * `walking`), then reads every title's state once; pages are fixed slices of
 * that, as HBO Max's are.
 */

/** Entries a page: the sync writes and checkpoints a page at a time */
const PAGE_ENTRIES = 50;

/** About one request a second, never the same beat twice */
const aboutASecond = (random: () => number = Math.random) =>
  800 + Math.floor(random() * 400);

const always = () => true;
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
  open: async (secret, profileId) => {
    const refreshed = await refresh(secret);
    if (!refreshed.ok) {
      return refreshed;
    }
    const profile = await readProfile(refreshed.session);
    if (!profile.ok) {
      return profile;
    }
    // Tokens are minted per profile: another one's plays would be synced as
    // this member's
    if (profile.id !== profileId) {
      return readFailure('profile-changed');
    }
    const { session } = refreshed;
    const pace = createPacer(undefined, undefined, aboutASecond);
    let swept: Swept | null = null;
    return {
      ok: true,
      session: {
        readPage: async (
          page,
          { hasTime = always } = { hasTime: always },
        ): Promise<PageRead | ReadFailure> => {
          if (!swept) {
            const read = await sweep({
              hasTime,
              kids: profile.kids,
              pace,
              profileId,
              session,
            });
            if (!read.ok) {
              return read;
            }
            if ('pending' in read) {
              return { ok: true, walking: { page, token: 'catalogue' } };
            }
            swept = read;
          }
          const entries = swept.entries.slice(
            page * PAGE_ENTRIES,
            (page + 1) * PAGE_ENTRIES,
          );
          return {
            ok: true,
            page: {
              entries,
              // States out of shape are counted once, on the first page
              invalid: page === 0 ? swept.invalid : 0,
              more: (page + 1) * PAGE_ENTRIES < swept.entries.length,
            },
          };
        },
        // Each open mints a new one; the sync stores it
        secret: refreshed.refreshToken,
      },
    };
  },
  watchProvider: DISNEY_PLUS_WATCH_PROVIDER,
};
