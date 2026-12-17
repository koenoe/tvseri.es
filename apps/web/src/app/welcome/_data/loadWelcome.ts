import 'server-only';

import type { AppWelcome, User, WatchProvider } from '@tvseri.es/schemas';
import { generateUsername } from '@tvseri.es/utils';
import { headers } from 'next/headers';
import { unauthorized } from 'next/navigation';
import { connection } from 'next/server';

import auth from '@/auth';
import { missingUser } from '@/auth/missingUser';
import {
  type BrowserDevice,
  browserDevice,
  browserFactsFrom,
} from '@/lib/extension/browserSupport';
import { getRegionFromHeaders, resolveRegionFromHeaders } from '@/lib/geo';
import { loadRegionProviders } from '@/lib/watchProviders/regionProviders';
import { streamingServices } from '@/lib/watchProviders/streamingServices';
import { readSetup } from '@/lib/welcome/account';
import { welcomeAnswer } from '@/lib/welcome/answer';
import { footBeforeRead } from '@/lib/welcome/historyFoot';
import { historySettled, setupAnswer } from '@/lib/welcome/setup';
import { loadWelcomeTop } from '@/lib/welcome/suggestions';

import {
  EMPTY_WELCOME_CONNECTIONS,
  type WelcomeConnections,
} from '../_lib/types';
import { loadWelcomeConnections } from './loadConnections';

/** Where Bring in the rest can connect: Chromium on a computer, else later */
export type WelcomeDevice = BrowserDevice;

export type WelcomeData = Readonly<{
  accessToken: string;
  /** Streamed syncable services' statuses and brought-in series (Chromium only) */
  connections: Promise<WelcomeConnections>;
  /** The visitor's country from the geo header; null without one */
  detected: string | null;
  device: WelcomeDevice;
  /** Bring in your history needs nothing more, as the server says (`historySettled`) */
  historyDone: boolean;
  /** The region's services, in TMDB's order; empty when they didn't load */
  providers: ReadonlyArray<WatchProvider>;
  region: string;
  user: User;
  welcome: AppWelcome;
}>;

/**
 * The welcome as the App API's `GET /welcome` builds it (`welcomeAnswer`),
 * with what the web's steps draw from the server: the region's services,
 * the member's own and where they are, and whether this browser can
 * connect a service. Signed out: the sign-in page (`unauthorized()`).
 */
export async function loadWelcome(): Promise<WelcomeData> {
  await connection();
  const [{ accessToken, user }, headerStore] = await Promise.all([
    auth(),
    headers(),
  ]);
  if (!user || !accessToken) {
    if ((await missingUser()) === 'failed') {
      throw new Error('[welcome] the account could not be read');
    }
    unauthorized();
  }
  const region = resolveRegionFromHeaders(user, headerStore);
  const picked = user.watchProviders ?? [];
  const facts = browserFactsFrom(headerStore);
  const device = browserDevice(facts);
  const setup = readSetup(accessToken).catch(() => null);
  // A failed read still leaves as the page knew: Go to Home once connected
  const connections = loadWelcomeConnections(accessToken, user.role, {
    includeServices: device === 'chromium',
  }).catch(async () => {
    const known = await setup;
    return {
      ...EMPTY_WELCOME_CONNECTIONS,
      foot: footBeforeRead(known ? historySettled(known) : false),
    };
  });
  const [status, top, providers] = await Promise.all([
    setup,
    loadWelcomeTop(picked, region).catch(() => null),
    loadRegionProviders(region)
      .then(streamingServices)
      .catch(() => []),
  ]);
  return {
    accessToken,
    connections,
    detected: getRegionFromHeaders(headerStore, null),
    device,
    historyDone: status ? historySettled(status) : false,
    providers,
    region,
    user,
    welcome: welcomeAnswer({
      generate: generateUsername,
      hasServices: picked.length > 0,
      region,
      setup: status ? setupAnswer(status, { handle: user.username }) : null,
      top,
      username: user.username,
    }),
  };
}
