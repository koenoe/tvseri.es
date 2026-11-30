import { PARAMOUNT_PLUS_WATCH_PROVIDER } from '@tvseri.es/constants';

import { readFailure } from '@/lib/connections/http';
import {
  type CookieJar,
  cookieJar,
  jarSecret,
  openJar,
  secretFromCookies,
} from '@/lib/connections/jar';
import { createPacer, pauseMs } from '@/lib/connections/pace';
import { openFailure, type ServiceReader } from '@/lib/connections/reader';
import { sweptPages } from '@/lib/connections/sweptPages';

import { LABEL, readProfile, SITE } from './client';
import { entriesOf, type Play, type Run, sweep } from './history';

/**
 * Paramount+ for the sync. The extension hands over www.paramountplus.com's
 * cookies, the stored secret; any answer may renew them. The profile is
 * the one active when linked (`activeProfile.userId`): the show records
 * answer for that user id only.
 *
 * There is no list of plays: the history is the market's shows and films
 * asked about (./history.ts), about 20 requests a member, so every night
 * reads it whole, as Disney+'s does: no lag, no candidates. Page 0 of a step
 * first makes sure the market is listed (a step that lists hands over to a
 * fresh one, `walking`), then reads every record once, paged by
 * ../connections/sweptPages.ts; only a page's own episodes are named.
 */

/**
 * Plays a page: the sync writes and checkpoints a page at a time. A page may
 * name each of its plays through a show's episode list not read before (a
 * first sync's), after page 0's sweep of about 20 requests: 20 keeps that
 * well inside a step's last two minutes (`safetyMs`), timeouts included.
 */
const PAGE_PLAYS = 20;

/** As the research read it, a few a second */
const quickPauseMs = () => pauseMs(300, 300);

const LOCALE = /^[a-z]{2}(?:-[a-z]{2})?$/;

/**
 * The catalogue's key: the site's locale (`PP_LOCALE`, `en-gb`), which
 * follows the region, else the profile's. Null when neither says: one
 * region's listing must never be shared with another's.
 */
const marketOf = (jar: CookieJar, locale: string | null): string | null => {
  const site = jar.cookies().find(({ name }) => name === 'PP_LOCALE')?.value;
  const market = (site ?? locale ?? '').toLowerCase();
  return LOCALE.test(market) ? market : null;
};

export const paramountReader: ServiceReader = {
  label: LABEL,
  link: async (cookies) => {
    const jar = cookieJar(cookies, SITE);
    const profile = await readProfile(jar);
    if (!profile.ok) {
      return profile;
    }
    return {
      // Reading any play needs the market's listing: the first sync's job
      latest: null,
      ok: true,
      profileId: profile.userId,
      profileName: profile.name,
      secret: secretFromCookies(jar.cookies()),
      total: null,
    };
  },
  open: async (secret, profileId) => {
    const jar = openJar(secret, SITE);
    if (!jar) {
      return readFailure('read-failed');
    }
    const profile = await readProfile(jar);
    if (!profile.ok) {
      return openFailure(profile, secret, jarSecret(jar, secret));
    }
    // Another profile's records would be synced as this member's
    if (profile.userId !== profileId) {
      return openFailure(
        readFailure('profile-changed'),
        secret,
        jarSecret(jar, secret),
      );
    }
    const market = marketOf(jar, profile.locale);
    if (!market) {
      console.error(`[${LABEL}] no locale to key the market’s listing by`);
      return openFailure(
        readFailure('changed'),
        secret,
        jarSecret(jar, secret),
      );
    }
    const run: Run = {
      jar,
      market,
      pace: createPacer(undefined, undefined, quickPauseMs),
      profile,
    };
    return {
      ok: true,
      session: {
        readPage: sweptPages<Play>({
          entriesOf: (plays, firstIndex, options) =>
            entriesOf(run, plays, firstIndex, options),
          pageSize: PAGE_PLAYS,
          sweep: (hasTime) => sweep(run, hasTime),
        }),
        // Any answer may renew the cookies
        get secret() {
          return jarSecret(jar, secret);
        },
      },
    };
  },
  watchProvider: PARAMOUNT_PLUS_WATCH_PROVIDER,
};
