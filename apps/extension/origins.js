// The one site a build talks to. The dev copy `pnpm dev` writes (`dev-build/`,
// `writeDevExtension`) rewrites the SITE_ORIGIN line to the local dev server.

// chrome.storage.local: each service's last good link from this browser,
// `results[origin][service]`, with the tvseri.es account it went to: the
// consent a Sync now without Continue rests on, never what the popup shows
export const RESULTS_KEY = 'results';
// chrome.storage.local: the signed-in member's services as the site last
// said them (`/settings/connections`), `connections[origin]`:
// `{ account, at, signedIn, services }`. What the popup and the toolbar icon
// show, so every computer on the account shows the same; kept only for a
// fast first paint, the site asked again as the popup opens
export const CONNECTIONS_KEY = 'connections';
// chrome.storage.session: why a service's last link failed, until the popup
// says so. Apart from the results, so a failed retry never hides a good link
export const failedKey = (service) => `failed:${service}`;

export const PRODUCTION_ORIGIN = 'https://www.tvseri.es';
// The dev build rewrites this line: keep it as is
export const SITE_ORIGIN = PRODUCTION_ORIGIN;

/** Whether a site may hand this extension a code and receive a session */
export const allowedOrigin = (origin) => origin === SITE_ORIGIN;

/**
 * Under a lock the popup and the worker share, so a link landing while the
 * popup clears another never loses either change.
 */
export const updateResults = (change) =>
  navigator.locks.request(RESULTS_KEY, async () => {
    const { [RESULTS_KEY]: results = {} } =
      await chrome.storage.local.get(RESULTS_KEY);
    await chrome.storage.local.set({ [RESULTS_KEY]: change(results) });
  });

/** The site's last answer about the member's services, or null before one */
export const readConnections = async () => {
  const { [CONNECTIONS_KEY]: all } =
    await chrome.storage.local.get(CONNECTIONS_KEY);
  return all?.[SITE_ORIGIN] ?? null;
};

/**
 * What the popup and the icon show a service from: the site's answer, and
 * this browser's own links for when the site hasn't answered with the
 * member's services (not yet, or no session seen)
 */
export const readLinks = async () => {
  const [connections, { [RESULTS_KEY]: results }] = await Promise.all([
    readConnections(),
    chrome.storage.local.get(RESULTS_KEY),
  ]);
  return { connections, results: results?.[SITE_ORIGIN] ?? {} };
};

/** Whether the shown links are the site's word, not this browser's */
export const fromSite = ({ connections }) => connections?.signedIn === true;

/**
 * A linked service as shown (`{ problem, profile, words }`), or null. Only
 * a 200 from the site replaces this browser's own links: before one, and
 * while the site sees no session (its cookie may not reach it), the links
 * this browser made show as they always have
 */
export const linkedOf = (links, service) => {
  if (fromSite(links)) {
    const entry = links.connections.services?.[service];
    return entry?.linked === true ? entry : null;
  }
  const result = links.results[service];
  return result?.ok === true
    ? {
        problem: false,
        profile: result.profile ?? null,
        words: ['Linked from this browser', result.profile]
          .filter(Boolean)
          .join(' · '),
      }
    : null;
};
