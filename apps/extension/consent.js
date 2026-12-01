// Consent, shared by the popup and the worker: no session is sent until
// Continue on the service's consent screen, however the code came in.

import { SERVICES } from './services.js';

// chrome.storage.session: the site's request waiting for the popup. It holds
// a live code, so never on disk
export const PENDING_KEY = 'pending';
// chrome.storage.session: how each recent site request ended, by its code,
// so the site asking after it hears so. Older than a code's life, a record is
// about some other code with the same digits, so it reads as gone
export const OUTCOMES_KEY = 'outcomes';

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

/** The outcomes still within a code's life */
export const liveOutcomes = (outcomes, now = Date.now()) =>
  Object.fromEntries(
    Object.entries(outcomes ?? {}).filter(
      ([, outcome]) => now - outcome.at < PENDING_TTL_MS,
    ),
  );

/**
 * Under a lock the popup and the worker share, so two records landing at
 * once never drop each other; the stale ones go on every write
 */
export const updateOutcomes = (change) =>
  navigator.locks.request(OUTCOMES_KEY, async () => {
    const { [OUTCOMES_KEY]: stored } =
      await chrome.storage.session.get(OUTCOMES_KEY);
    await chrome.storage.session.set({
      [OUTCOMES_KEY]: change(liveOutcomes(stored)),
    });
  });

/** Records how the request with `code` ended (`declined`, …) */
export const recordOutcome = (code, outcome) =>
  updateOutcomes((outcomes) => ({
    ...outcomes,
    [code]: { at: Date.now(), ...outcome },
  }));

/**
 * Where a site request stands, as `request-state` says it (`phase`):
 * `waiting` (held, the popup not showing it), `open` (the popup shows it),
 * `sending` (Continue pressed, the link running), `failed` (the last link
 * was refused, `reason` says why; a request still held can be tried
 * again), `linked`, `declined` (Cancel or All services in the popup),
 * `replaced` (a newer request took its place) and `gone` (expired, or never
 * heard of). The site's contract: apps/web reads these
 */
export const REQUEST_PHASES = [
  'waiting',
  'open',
  'sending',
  'failed',
  'linked',
  'declined',
  'replaced',
  'gone',
];

/**
 * The answer to `request-state`. `state` is the three-way answer of 0.5.2
 * and before (`waiting` while held, `declined`, else `gone`), kept as it was
 * for the site that reads only it
 */
export const requestState = ({ code, open, outcome, pending, sending }) => {
  const held = pending?.code === code;
  const state = held
    ? 'waiting'
    : outcome?.phase === 'declined'
      ? 'declined'
      : 'gone';
  if (sending) {
    return { phase: 'sending', state };
  }
  if (outcome?.phase === 'failed') {
    return { phase: 'failed', reason: outcome.reason, state };
  }
  if (outcome?.phase === 'linked' || !held) {
    return { phase: outcome?.phase ?? 'gone', state };
  }
  return { phase: open ? 'open' : 'waiting', state };
};
