// Consent, shared by the popup and the worker: no session is sent until
// Continue on the service's consent screen, however the code came in.

import { SERVICES } from './services.js';

// chrome.storage.session: the site's request waiting for the popup. It holds
// a live code, so never on disk
export const PENDING_KEY = 'pending';
// chrome.storage.session: the code of a request the viewer cancelled in the
// popup, so the site, asking after it, hears it was declined
export const DECLINED_KEY = 'declined';

/**
 * What Continue agrees to. A sign-in kept in the site's storage is read in
 * one of its tabs, opened in the background when none is open
 */
export const disclosure = (service) => {
  const { shortName, storageOrigin } = SERVICES[service];
  // What Continue sends, said before it (Chrome's user data policy)
  const sends = `Connects ${shortName} to tvseri.es. Run the first sync there, then your history syncs every night. Continue sends your ${shortName} session once, encrypted; disconnecting deletes it.`;
  return storageOrigin
    ? `${sends} A ${shortName} tab may open briefly in the background.`
    : sends;
};

export const isCode = (code) =>
  typeof code === 'string' && /^\d{4}$/.test(code);

// The site's codes live five minutes (LINK_CODE_LIFETIME_MS, a test checks)
export const PENDING_TTL_MS = 5 * 60_000;

export const livePending = (pending, now = Date.now()) =>
  pending &&
  Object.hasOwn(SERVICES, pending.service) &&
  now - pending.at < PENDING_TTL_MS
    ? pending
    : null;
