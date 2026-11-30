import { NETFLIX_WATCH_PROVIDER } from '@tvseri.es/constants';
import { netflixRow } from '@tvseri.es/import';

import { readFailure } from '@/lib/connections/http';
import {
  cookiesFromSecret,
  jarSecret,
  secretFromCookies,
} from '@/lib/connections/jar';
import type { HistoryEntry, ServiceReader } from '@/lib/connections/reader';

import {
  netflixTestRead,
  openSession,
  readActivityPage,
  readProgress,
} from './viewingActivity';

/** Netflix for the sync; an entry is remembered by its `movieID` */
export const netflixReader: ServiceReader = {
  label: 'NETFLIX SYNC',
  link: async (cookies) => {
    const read = await netflixTestRead(cookies);
    if (!read.ok) {
      return read;
    }
    return {
      latest: read.latest,
      ok: true,
      profileId: read.guid,
      profileName: read.profileName,
      secret: secretFromCookies(read.cookies),
      total: read.total,
    };
  },
  open: async (secret, profileId) => {
    const cookies = cookiesFromSecret(secret);
    if (!cookies) {
      return readFailure('read-failed');
    }
    const opened = await openSession(cookies);
    if (!opened.ok) {
      return opened;
    }
    const { session } = opened;
    // Positions are the session's profile's: read on another profile, every
    // episode would be read past unmarked and never come round again. A link
    // stored under the page's first guid (before 30 Nov 2026) is the same
    // link, read on the profile on screen as it always was
    if (session.guid !== profileId && session.linkedBefore !== profileId) {
      return readFailure('profile-changed');
    }
    return {
      ok: true,
      session: {
        readPage: async (page) => {
          const read = await readActivityPage(session, page);
          if (!read.ok) {
            return read;
          }
          const rows = read.page.items.map((item, index) => ({
            item,
            row: netflixRow(item, index),
          }));
          const progress = await readProgress(
            session,
            rows.flatMap(({ item, row }) =>
              row.kind === 'episode' ? [item.movieID] : [],
            ),
          );
          if (!progress.ok) {
            return progress;
          }
          const entries = rows.map(({ item, row }): HistoryEntry => {
            const key = String(item.movieID);
            if (row.kind !== 'episode') {
              return { key, row: null, watchedAt: item.date };
            }
            if (progress.finished.has(item.movieID)) {
              return { key, row: row.row, watchedAt: item.date };
            }
            // Not to the end: never marked; its row only when Netflix's own
            // position says it stopped short (a suggestion may come of it)
            return {
              key,
              row: progress.short.has(item.movieID) ? row.row : null,
              unfinished: true,
              watchedAt: item.date,
            };
          });
          return { ok: true, page: { entries, invalid: read.page.invalid } };
        },
        // Netflix may renew cookies on any page
        get secret() {
          return jarSecret(session.jar, secret);
        },
      },
    };
  },
  watchProvider: NETFLIX_WATCH_PROVIDER,
};
