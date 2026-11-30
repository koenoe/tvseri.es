import { NETFLIX_WATCH_PROVIDER } from '@tvseri.es/constants';
import { netflixRow } from '@tvseri.es/import';

import { readFailure } from '@/lib/connections/http';
import { jarSecret, openJar, secretFromCookies } from '@/lib/connections/jar';
import {
  type HistoryEntry,
  openFailure,
  type ServiceReader,
} from '@/lib/connections/reader';

import {
  LABEL,
  netflixTestRead,
  openSession,
  readActivityPage,
  readProgress,
  SITE,
} from './viewingActivity';

/** Netflix for the sync; an entry is remembered by its `movieID` */
export const netflixReader: ServiceReader = {
  label: LABEL,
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
    const jar = openJar(secret, SITE);
    if (!jar) {
      return readFailure('read-failed');
    }
    const opened = await openSession(jar);
    if (!opened.ok) {
      return openFailure(opened, secret, jarSecret(jar, secret));
    }
    const { session } = opened;
    // The history is the session's profile's: read on another one, its
    // plays would be written as this member's
    if (session.guid !== profileId) {
      return openFailure(
        readFailure('profile-changed'),
        secret,
        jarSecret(jar, secret),
      );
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
