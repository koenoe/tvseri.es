// The service worker: hands a streaming service's browser session to
// tvseri.es, against a code the site minted, only after Continue on the
// popup's consent screen, or for a Sync now for the account this browser
// linked the service to before. Sync then runs on the server.

import {
  isCode,
  liveOutcomes,
  livePending,
  OUTCOMES_KEY,
  PENDING_KEY,
  PENDING_TTL_MS,
  recordOutcome,
  requestState,
  updateOutcomes,
} from './consent.js';
import {
  allowedOrigin,
  CONNECTIONS_KEY,
  failedKey,
  fromSite,
  linkedOf,
  RESULTS_KEY,
  readConnections,
  readLinks,
  SITE_ORIGIN,
  updateResults,
} from './origins.js';
import {
  CONNECTIONS_PATH,
  checkPath,
  linkPath,
  SERVICE_IDS,
  SERVICES,
} from './services.js';

/** The cookie fields the API's link schema accepts */
const cookieForApi = (cookie) => ({
  domain: cookie.domain,
  expiresDate: cookie.expiresDate ?? null,
  httpOnly: cookie.httpOnly,
  name: cookie.name,
  path: cookie.path,
  sameSite: cookie.sameSite === 'unspecified' ? null : cookie.sameSite,
  secure: cookie.secure,
  value: cookie.value,
});

// The API gives up after 15s; a fetch answering after 30s may outlive this
// worker, so the link stops waiting in between
const LINK_TIMEOUT_MS = 25_000;

// A background tab opened only to read the site's storage: well within the
// link's own wait
const TAB_LOAD_TIMEOUT_MS = 12_000;

// chrome.storage.session: the tab the worker opened for a read, until it
// closes it. One left behind (the worker stopped mid-read) is closed before
// the next read opens another
const READ_TAB_KEY = 'readTab';

/**
 * Runs in the service's tab, so it must stand alone. Renews the site's
 * sign-in as its web app does and returns only the access token that gives
 * (a few hours' worth; the server reads its expiry off it), what the
 * renewal says of the session and the profile it was minted for: the
 * refresh token and the rest of the site's storage stay in the tab. While
 * the site's own access token has half an hour left, and its session says
 * the country and whether the profile is a kids one, that is handed over
 * instead, renewing nothing. The site keys its storage by its client
 * id (`__bam_sdk_access--<client>_<env>`), and an older client's keys may
 * linger: the renewal's client wins, else the newest token, and the profile
 * is always the one stored beside that token. `reason` says why there's no
 * token: `signed-out` (none stored, or Disney refused it), `no-profile`
 * (still on the profile picker) or `test-read-failed` (no answer to read).
 */
async function renewDisneySignIn(clientId, renewal) {
  const ACCESS = '__bam_sdk_access--';
  const SESSION = '__bam_sdk_session_info--';
  // Long enough for a sync: a token with less left is renewed
  const STORED_LEAST_LEFT_MS = 30 * 60_000;
  const parsed = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null');
    } catch {
      return null;
    }
  };
  // A JWT's payload, null for a token that isn't one
  const payloadOf = (token) => {
    try {
      const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(part));
    } catch {
      return null;
    }
  };
  const issuedAt = (token) => {
    const iat = payloadOf(token)?.iat;
    return typeof iat === 'number' ? iat : 0;
  };
  const signIns = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (key?.startsWith(ACCESS)) {
      const context = parsed(key)?.context;
      const token = context?.refreshToken;
      if (typeof token === 'string') {
        // The site's own access token beside it; the field's name is read
        // off the SDK's habits, unconfirmed: without one, it renews
        const access = context.token ?? context.accessToken;
        signIns.push({
          access: typeof access === 'string' ? access : null,
          suffix: key.slice(ACCESS.length),
          token,
        });
      }
    }
  }
  const own = signIns.filter(({ suffix }) => suffix.startsWith(clientId));
  const chosen = (own.length > 0 ? own : signIns).reduce(
    (best, signIn) =>
      !best || issuedAt(signIn.token) > issuedAt(best.token) ? signIn : best,
    null,
  );
  if (!chosen) {
    return { reason: 'signed-out' };
  }
  // The one stored beside the token; else the client's, else any (as the
  // site may key its session apart from its token)
  const profiles = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (key?.startsWith(SESSION)) {
      const info = parsed(key);
      const id = info?.profile?.id;
      if (typeof id === 'string') {
        profiles.push({ id, info, suffix: key.slice(SESSION.length) });
      }
    }
  }
  const profile =
    profiles.find(({ suffix }) => suffix === chosen.suffix) ??
    profiles.find(({ suffix }) => suffix.startsWith(clientId)) ??
    profiles[0];
  const profileId = profile?.id;
  if (typeof profileId !== 'string') {
    return { reason: 'no-profile' };
  }
  const isCountry = (value) =>
    typeof value === 'string' && /^[A-Z]{2}$/.test(value);
  // The site's own token: only with the session's country and kids flag,
  // so a kids profile's catalogue never passes for the market's
  const storedCountry = profile.info?.location?.countryCode;
  const storedKids = profile.info?.profile?.kidsModeEnabled;
  const storedExp = chosen.access ? payloadOf(chosen.access)?.exp : undefined;
  if (
    typeof storedExp === 'number' &&
    storedExp * 1000 - Date.now() >= STORED_LEAST_LEFT_MS &&
    isCountry(storedCountry) &&
    typeof storedKids === 'boolean'
  ) {
    return {
      access: {
        accessToken: chosen.access,
        country: storedCountry,
        kids: storedKids,
        profileId,
      },
    };
  }
  let answer = null;
  try {
    const response = await fetch(renewal.url, {
      body: JSON.stringify({
        query:
          'mutation refreshToken($input:RefreshTokenInput!){refreshToken(refreshToken:$input){activeSession{sessionId}}}',
        variables: { input: { refreshToken: chosen.token } },
      }),
      headers: {
        accept: 'application/json',
        // The app's key, not a bearer: Disney's own scheme for this call
        authorization: renewal.clientKey,
        'content-type': 'application/json',
        'x-disney-identity-operation': 'refreshToken',
        ...renewal.headers,
      },
      method: 'POST',
      // Well within the link's own wait: a hung renewal fails, not the popup
      signal: AbortSignal.timeout(10_000),
    });
    answer = await response.json();
  } catch {
    return { reason: 'test-read-failed' };
  }
  // Only Disney's refusal of the refresh token is signed out, never a
  // refused app key or version, which no sign-in would fix
  const codes = (Array.isArray(answer?.errors) ? answer.errors : []).flatMap(
    (error) => [error?.code, error?.extensions?.code],
  );
  if (codes.some((code) => /invalid[._]grant/.test(String(code)))) {
    return { reason: 'signed-out' };
  }
  const sdk = answer?.extensions?.sdk;
  const accessToken = sdk?.token?.accessToken;
  if (typeof accessToken !== 'string' || accessToken === '') {
    return { reason: 'test-read-failed' };
  }
  // A renewal that leaves out the country or the kids flag falls back to the
  // stored session's; with neither known, a guessed `kids: false` would pass
  // a kids profile's catalogue for the market's, so it's a failed read
  const renewedCountry = sdk.session?.location?.countryCode;
  const renewedKids = sdk.session?.profile?.kidsModeEnabled;
  const country = isCountry(renewedCountry) ? renewedCountry : storedCountry;
  const kids = typeof renewedKids === 'boolean' ? renewedKids : storedKids;
  if (!isCountry(country) || typeof kids !== 'boolean') {
    return { reason: 'test-read-failed' };
  }
  return { access: { accessToken, country, kids, profileId } };
}

/** Resolves once the tab has loaded; the status needs no `tabs` permission */
const loaded = (tabId) =>
  new Promise((resolve, reject) => {
    const done = () => {
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(listener);
    };
    const listener = (id, change) => {
      if (id === tabId && change.status === 'complete') {
        done();
        resolve();
      }
    };
    const timer = setTimeout(() => {
      done();
      reject(new Error('The tab did not load'));
    }, TAB_LOAD_TIMEOUT_MS);
    chrome.tabs.onUpdated.addListener(listener);
    // It may have loaded before the listener was added
    (async () => {
      const tab = await chrome.tabs.get(tabId).catch(() => null);
      if (tab?.status === 'complete') {
        done();
        resolve();
      }
    })();
  });

/**
 * Throws when the script can't run: a tab Chrome put to sleep, or one that
 * left the site (a redirect), which the host permission doesn't cover
 */
const readTab = async (tabId, config) => {
  const [frame] = await chrome.scripting.executeScript({
    args: [config.storageClientId, config.renewal],
    func: renewDisneySignIn,
    target: { tabId },
  });
  if (!frame?.result) {
    throw new Error('The read returned nothing');
  }
  return frame.result;
};

/** A background tab on the site, read once and closed; never two at once */
const readInNewTab = async (config) => {
  const { [READ_TAB_KEY]: left } =
    await chrome.storage.session.get(READ_TAB_KEY);
  if (left !== undefined) {
    await chrome.tabs.remove(left).catch(() => {});
  }
  const tab = await chrome.tabs.create({
    active: false,
    url: `${config.storageOrigin}/`,
  });
  await chrome.storage.session.set({ [READ_TAB_KEY]: tab.id });
  try {
    await loaded(tab.id);
    return await readTab(tab.id, config);
  } finally {
    await chrome.tabs.remove(tab.id).catch(() => {});
    await chrome.storage.session.remove(READ_TAB_KEY);
  }
};

/**
 * The sign-in a site keeps in its own storage, renewed in one of its tabs.
 * An open tab is used where it is; without one (or one that can't be read),
 * a background tab is opened for it and closed after. Throws when the site
 * didn't load.
 */
const readSiteStorage = async (config) => {
  const [open] = await chrome.tabs.query({ url: `${config.storageOrigin}/*` });
  if (open?.id !== undefined) {
    const read = await readTab(open.id, config).catch(() => null);
    if (read) {
      return read;
    }
  }
  return readInNewTab(config);
};

// A Continue pressed again (the popup reopened) joins the read under way
// rather than opening a second tab. Lost with the worker, which is fine: the
// stored tab id closes what a stopped read left
const reading = new Map();
const readSiteStorageOnce = (config) => {
  const running = reading.get(config.storageOrigin);
  if (running) {
    return running;
  }
  const read = readSiteStorage(config).finally(() =>
    reading.delete(config.storageOrigin),
  );
  reading.set(config.storageOrigin, read);
  return read;
};

/**
 * What the link posts besides its code (the cookie jar, or the site's
 * stored sign-in), or why there's nothing to post
 */
const sessionOf = async (config) => {
  if (config.storageOrigin) {
    const renewed = await readSiteStorageOnce(config).catch(() => null);
    if (!renewed) {
      return { reason: 'site-not-loaded' };
    }
    return renewed.access
      ? { session: { cookies: [], storage: renewed.access } }
      : { reason: renewed.reason };
  }
  const cookies = await chrome.cookies.getAll({
    domain: config.cookieDomain,
  });
  return cookies.some((cookie) => cookie.name === config.sessionCookie)
    ? { session: { cookies: cookies.map(cookieForApi) } }
    : { reason: 'signed-out' };
};

// The route is public (the extension can't hold the site's API key): the
// code is the proof
async function link({ code, service }) {
  const config = SERVICES[service];
  if (!config) {
    return { ok: false, reason: 'unavailable' };
  }
  const { reason, session } = await sessionOf(config);
  if (!session) {
    // A sign-in renewed in the site's tab fails out of the server's sight:
    // it hears why (no session, nothing else), the code left unspent
    if (config.storageOrigin) {
      await fetch(`${SITE_ORIGIN}${linkPath(service)}`, {
        body: JSON.stringify({ code, cookies: [], failed: reason }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
        signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
      }).catch(() => undefined);
    }
    return { ok: false, reason };
  }
  const response = await fetch(`${SITE_ORIGIN}${linkPath(service)}`, {
    body: JSON.stringify({
      code,
      ...session,
      // The session belongs to this browser: tvseri.es reads as it
      userAgent: navigator.userAgent,
    }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
    signal: AbortSignal.timeout(LINK_TIMEOUT_MS),
  });
  const answer = await response.json().catch(() => null);
  if (response.ok && answer?.ok) {
    return { ok: true, profile: answer.profile ?? null };
  }
  return { ok: false, reason: answer?.reason || 'unavailable' };
}

// Per site and per service, so linking a second service never overwrites
// the first
const storeLinked = (service, result) =>
  updateResults((results) => ({
    ...results,
    [SITE_ORIGIN]: { ...results[SITE_ORIGIN], [service]: result },
  }));

/** The site's request with this code, if it's still the one held */
const heldRequest = async ({ code, service }) => {
  const { [PENDING_KEY]: stored } =
    await chrome.storage.session.get(PENDING_KEY);
  const pending = livePending(stored);
  return pending?.code === code && pending.service === service ? pending : null;
};

/** A Sync now going without Continue (`quiet`) asks for it after all */
const askConsent = async (message) => {
  const held = await heldRequest(message);
  if (held?.quiet) {
    const { quiet: _, username: __, ...request } = held;
    await chrome.storage.session.set({ [PENDING_KEY]: request });
  }
};

// The popup closes on blur, maybe before the reply: the worker drops the
// site's request itself, unless a newer one took its place
const dropPending = async (message) => {
  if (await heldRequest(message)) {
    await chrome.storage.session.remove(PENDING_KEY);
  }
};

/**
 * The one link flow: the popup's Continue, or a Sync now for the account
 * this browser linked the service to before (`sync`). A failure never
 * replaces a good link (the site's connection may be fine): it's kept apart,
 * for a popup that closed before the reply
 */
const runLink = async (message) => {
  // Network failure, or an answer that isn't JSON
  const result = await link(message).catch(() => ({
    ok: false,
    reason: 'unavailable',
  }));
  try {
    if (result.ok) {
      // The account it went to, so a later Sync now for the same one can
      // go without Continue (`sync`)
      await storeLinked(message.service, {
        ...result,
        ...(typeof message.username === 'string' && {
          username: message.username,
        }),
      });
      await chrome.storage.session.remove(failedKey(message.service));
      // The site's own word on it, for the popup and the icon
      askAgain();
      // Before the request goes, so the site never hears it as gone
      await recordOutcome(message.code, { phase: 'linked' });
      await dropPending(message);
    } else {
      await chrome.storage.session.set({
        [failedKey(message.service)]: result.reason,
      });
      await recordOutcome(message.code, {
        phase: 'failed',
        reason: result.reason,
      });
      // A Sync now that went without Continue now waits for it, so the
      // viewer can fix what failed and try again from the popup
      await askConsent(message);
    }
  } catch {}
  return result;
};

// A successful POST spends the code: a Continue pressed again (the popup
// reopened) while one runs joins it rather than posting the code twice
const linking = new Map();
const linkAndStore = (message) => {
  const key = `${message.service}:${message.code}`;
  const running = linking.get(key);
  if (running) {
    return running;
  }
  const run = runLink(message).finally(() => linking.delete(key));
  linking.set(key, run);
  return run;
};

// The check answers well within the popup's patience: it only reads
const CHECK_TIMEOUT_MS = 10_000;

/**
 * Whose tvseri.es account a code links to, shown before Continue. Sends the
 * code only; the site doesn't spend it here, but a wrong one counts against
 * the link's limit.
 */
const check = async ({ code, service }) => {
  try {
    const response = await fetch(`${SITE_ORIGIN}${checkPath(service)}`, {
      body: JSON.stringify({ code }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    const answer = await response.json().catch(() => null);
    if (response.ok && answer?.ok && typeof answer.username === 'string') {
      return { ok: true, username: answer.username };
    }
    return {
      ok: false,
      reason:
        answer?.reason === 'bad-code' || answer?.reason === 'rate-limited'
          ? answer.reason
          : 'unavailable',
    };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
};

// A page's ping asks the site again only past this; the popup always asks
const CONNECTIONS_FRESH_MS = 60_000;

/** One service as the site said it; null for one it couldn't read */
const connectionOf = (entry) => {
  if (entry?.linked === false) {
    return { linked: false };
  }
  if (entry?.linked === true && typeof entry.words === 'string') {
    return {
      linked: true,
      problem: entry.problem === true,
      profile: typeof entry.profile === 'string' ? entry.profile : null,
      words: entry.words,
    };
  }
  return null;
};

/**
 * The site's answer, with the site's cookie (the host permission makes the
 * request same-site): a 401 is signed out; an outage, or an answer that
 * isn't one, is null, and what was known stays
 */
const fetchConnections = async () => {
  const response = await fetch(`${SITE_ORIGIN}${CONNECTIONS_PATH}`, {
    credentials: 'include',
    signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
  }).catch(() => null);
  if (response?.status === 401) {
    return { signedIn: false };
  }
  const answer = response?.ok ? await response.json().catch(() => null) : null;
  return typeof answer?.services === 'object' && answer.services !== null
    ? {
        account: answer.account ?? null,
        services: answer.services,
        signedIn: true,
      }
    : null;
};

/**
 * Asks the site for the signed-in member's services and keeps its answer
 * whole: another member signed in replaces the last one's. A service whose
 * status didn't load keeps what the same member's last answer said
 */
const askConnections = async () => {
  const answer = await fetchConnections();
  if (!answer) {
    return;
  }
  await navigator.locks.request(CONNECTIONS_KEY, async () => {
    const { [CONNECTIONS_KEY]: all = {} } =
      await chrome.storage.local.get(CONNECTIONS_KEY);
    const known = all[SITE_ORIGIN];
    const same = known?.signedIn && known.account === answer.account;
    const next = answer.signedIn
      ? {
          account: answer.account,
          at: Date.now(),
          services: Object.fromEntries(
            SERVICE_IDS.map((id) => [
              id,
              connectionOf(answer.services[id]) ??
                (same ? (known.services?.[id] ?? null) : null),
            ]),
          ),
          signedIn: true,
        }
      : { at: Date.now(), signedIn: false };
    await chrome.storage.local.set({
      [CONNECTIONS_KEY]: { ...all, [SITE_ORIGIN]: next },
    });
  });
};

// Questions that overlap share one request
let asking = null;
/** `force`: asked even when the last answer is recent (the popup opening) */
const refreshConnections = (force = false) => {
  asking ??= (async () => {
    const known = force ? null : await readConnections();
    if (known && Date.now() - known.at < CONNECTIONS_FRESH_MS) {
      return;
    }
    await askConnections();
  })()
    .catch(() => {})
    .finally(() => {
      asking = null;
    });
  return asking;
};

/**
 * After a change this browser made (a link): a question already out may
 * have been read before it landed, so this one waits for it and asks anew
 */
const askAgain = async () => {
  await asking;
  await refreshConnections(true);
};

// Only our own popup may ask
const ANSWER = { check, link: linkAndStore };

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // The popup opening: the site's answer lands in storage, where the popup
  // reads it
  if (message?.type === 'connections' && sender.id === chrome.runtime.id) {
    (async () => {
      await refreshConnections(true);
      sendResponse({ ok: true });
    })();
    return true; // the reply is async
  }
  const answer = Object.hasOwn(ANSWER, message?.type)
    ? ANSWER[message.type]
    : null;
  if (
    !answer ||
    sender.id !== chrome.runtime.id ||
    !isCode(message.code) ||
    !Object.hasOwn(SERVICES, message.service)
  ) {
    return false;
  }
  (async () => {
    sendResponse(await answer(message));
  })();
  return true; // the reply is async
});

// Each open popup's port and the site request it shows (null: none). A
// port closing is the popup closing, chosen or not; the worker stopping
// closes it too, and the popup connects again
const showing = new Map();
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'popup' || port.sender?.id !== chrome.runtime.id) {
    return;
  }
  showing.set(port, null);
  port.onMessage.addListener((message) => {
    showing.set(port, isCode(message?.showing) ? message.showing : null);
  });
  port.onDisconnect.addListener(() => showing.delete(port));
});

// The site's messages (`externally_connectable`). A code from the site never
// links by itself: it waits as a pending request for Continue in the popup.
// The site hears `pending-consent` at once and polls its own status, as a
// reply held until the viewer decides would die with this worker (it sleeps
// after ~30s idle) or the site's timeout.
const answerSite = (message, sender, sendResponse) => {
  if (message?.type === 'ping') {
    // A tvseri.es page loading (or showing again): its member's services
    // may have changed there
    refreshConnections();
    sendResponse({
      installed: true,
      services: SERVICE_IDS,
      // Those it syncs at the member's Sync now (0.5.4 on)
      syncs: SERVICE_IDS.filter((id) => SERVICES[id].manualSync),
      version: chrome.runtime.getManifest().version,
    });
    return false;
  }
  // The site's Cancel: its request is dropped, unless a newer one took
  // its place. `expired`: the card's code ran out, kept as gone so an open
  // popup says the code expired rather than closing as on a Cancel
  if (message?.type === 'cancel' && isCode(message.code)) {
    (async () => {
      const { [PENDING_KEY]: pending } =
        await chrome.storage.session.get(PENDING_KEY);
      if (pending?.code === message.code) {
        if (message.expired === true) {
          await recordOutcome(message.code, { phase: 'gone' });
        }
        await chrome.storage.session.remove(PENDING_KEY);
      }
      sendResponse({ ok: true });
    })();
    return true; // the reply is async
  }
  // `{ state, phase, reason? }` (`requestState` in consent.js)
  if (message?.type === 'request-state' && isCode(message.code)) {
    (async () => {
      const stored = await chrome.storage.session.get([
        PENDING_KEY,
        OUTCOMES_KEY,
      ]);
      // The site asks every second while its code lives: a request found
      // past that goes, badge and all
      await dropStalePending();
      sendResponse(
        requestState({
          code: message.code,
          open: [...showing.values()].includes(message.code),
          outcome: liveOutcomes(stored[OUTCOMES_KEY])[message.code],
          pending: livePending(stored[PENDING_KEY]),
          sending: [...linking.keys()].some((key) =>
            key.endsWith(`:${message.code}`),
          ),
        }),
      );
    })();
    return true; // the reply is async
  }
  // `sync`: only a manual-sync service; every other one syncs on the
  // server, its session sent at Continue
  if (
    (message?.type === 'link' ||
      (message?.type === 'sync' && SERVICES[message.service]?.manualSync)) &&
    isCode(message.code) &&
    Object.hasOwn(SERVICES, message.service)
  ) {
    (async () => {
      const request = { code: message.code, service: message.service };
      // The same request sent again ("Open it again") only reopens the
      // popup: its time is the code's, which doesn't restart either
      let pending = await heldRequest(request);
      if (!pending) {
        // A Sync now for the account this browser linked the service to
        // goes without Continue: the press on the site was the viewer's say
        const same =
          message.type === 'sync' ? await sameAccount(request) : null;
        pending = {
          at: Date.now(),
          ...request,
          ...(message.type === 'sync' && { sync: true }),
          ...(same && { quiet: true, username: same.username }),
        };
        await holdRequest(pending);
      }
      sendResponse({
        ok: false,
        reason: pending.quiet ? 'syncing' : 'pending-consent',
      });
      try {
        // Chrome 127+, here without a user gesture. If it fails (no focused
        // window, an older Chrome), the popup shows the request when next
        // opened; a sync runs all the same
        await chrome.action.openPopup(
          sender.tab ? { windowId: sender.tab.windowId } : undefined,
        );
      } catch {}
      if (pending.quiet) {
        // Joins the one under way for a request sent again
        await linkAndStore({ ...request, username: pending.username });
      }
    })();
    return true; // the reply is async
  }
  return false;
};

/**
 * Holds a new site request for the popup. A request with the same digits
 * before it is no longer what this one is, and the one it takes the place
 * of hears so
 */
const holdRequest = async (request) => {
  const { [PENDING_KEY]: stored } =
    await chrome.storage.session.get(PENDING_KEY);
  const held = livePending(stored);
  await updateOutcomes(({ [request.code]: _, ...rest }) =>
    held
      ? { ...rest, [held.code]: { at: Date.now(), phase: 'replaced' } }
      : rest,
  );
  await chrome.storage.session.set({ [PENDING_KEY]: request });
};

/**
 * The account a Sync now's code links to, when it's the one this browser
 * linked the service to (kept from 0.5.4 on): the code is checked, never
 * spent. Null otherwise, and Continue decides
 */
const sameAccount = async ({ code, service }) => {
  const { [RESULTS_KEY]: results } =
    await chrome.storage.local.get(RESULTS_KEY);
  const linked = results?.[SITE_ORIGIN]?.[service];
  if (!linked?.ok || typeof linked.username !== 'string') {
    return null;
  }
  const checked = await check({ code, service });
  return checked.ok && checked.username === linked.username ? checked : null;
};

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) =>
  allowedOrigin(sender.origin)
    ? answerSite(message, sender, sendResponse)
    : false,
);

// The toolbar dot is lit while the site says the signed-in member has a
// service linked, from whichever computer: as of its last 200 (the popup
// opening, a tvseri.es page's ping, a link, the browser starting). Before
// one, and while the site sees no session, this browser's own links light
// it, as they always have (`linkedOf`). A site
// request waiting for Continue badges it; a Sync now going without Continue
// only says so in the title
const ICON_SIZES = [16, 32, 48, 128];
const iconSet = (variant) =>
  Object.fromEntries(
    ICON_SIZES.map((size) => [size, `icons/${variant}-${size}.png`]),
  );
// The site's cyan, with black text at full contrast
const BADGE_COLOUR = '#00ffff';
const BADGE_TEXT_COLOUR = '#000000';

// Without alarms, a request running out while the worker sleeps is found by
// the next thing that wakes it: the site's question, the popup, this timer
let badgeExpiry = null;

const paintNow = async () => {
  const [links, { [PENDING_KEY]: stored }] = await Promise.all([
    readLinks(),
    chrome.storage.session.get(PENDING_KEY),
  ]);
  const pending = livePending(stored);
  const linked = SERVICE_IDS.filter((id) => linkedOf(links, id)).map(
    (id) => SERVICES[id].name,
  );
  const connected = linked.length > 0;
  // A sync going without Continue waits for nothing from the viewer
  const waits = pending && !pending.quiet;
  await chrome.action.setIcon({ path: iconSet(connected ? 'active' : 'idle') });
  await chrome.action.setBadgeText({ text: waits ? '1' : '' });
  if (waits) {
    await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOUR });
    // Chrome 110+
    await chrome.action.setBadgeTextColor?.({ color: BADGE_TEXT_COLOUR });
  }
  const name = pending ? SERVICES[pending.service].name : null;
  let title = connected
    ? `tvseri.es · ${linked.join(', ')} ${fromSite(links) ? 'connected' : 'linked'}`
    : 'tvseri.es';
  if (pending) {
    title = pending.quiet
      ? `tvseri.es · Syncing ${name}`
      : `tvseri.es · Confirm ${name}`;
  }
  await chrome.action.setTitle({ title });
  clearTimeout(badgeExpiry);
  badgeExpiry = pending
    ? setTimeout(dropStalePending, pending.at + PENDING_TTL_MS - Date.now())
    : null;
};

// One paint at a time, each from its own read: a link changes the results
// and the request at once, and the later read must paint last
let painting = Promise.resolve();
const paintAction = () => {
  painting = painting.then(paintNow).catch(() => {});
  return painting;
};

/** A request past its code's life goes, and its badge with it */
async function dropStalePending() {
  const { [PENDING_KEY]: stored } =
    await chrome.storage.session.get(PENDING_KEY);
  if (stored && !livePending(stored)) {
    await chrome.storage.session.remove(PENDING_KEY);
  }
}

chrome.runtime.onInstalled.addListener(paintAction);
chrome.runtime.onInstalled.addListener(() => refreshConnections(true));
// 0.3.1 and before kept a consent record that nothing read
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'update') {
    await chrome.storage.local.remove('consent');
  }
});
chrome.runtime.onStartup.addListener(paintAction);
chrome.runtime.onStartup.addListener(() => refreshConnections(true));
chrome.storage.onChanged.addListener((changes, area) => {
  if (
    (area === 'local' &&
      (CONNECTIONS_KEY in changes || RESULTS_KEY in changes)) ||
    (area === 'session' && PENDING_KEY in changes)
  ) {
    paintAction();
  }
});
