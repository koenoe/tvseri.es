import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { type ChromeRuntime, readRequestState } from './extension';

/**
 * The extension's service worker (apps/extension/background.js), run as
 * the extension runs it against a fake `chrome`: which site it answers,
 * and that a session only ever leaves for that site.
 */

type Listener = (
  message: unknown,
  sender: Readonly<Record<string, unknown>>,
  sendResponse: (reply: unknown) => void,
) => boolean;

const listeners: { external: Array<Listener>; internal: Array<Listener> } = {
  external: [],
  internal: [],
};

type Keys = string | ReadonlyArray<string>;

/** A chrome.storage area in memory, so a test reads what the worker left */
const area = () => {
  const data = new Map<string, unknown>();
  const keysOf = (keys: Keys) => (typeof keys === 'string' ? [keys] : keys);
  return {
    data,
    get: vi.fn(async (keys: Keys) =>
      Object.fromEntries(
        keysOf(keys)
          .filter((key) => data.has(key))
          .map((key) => [key, data.get(key)]),
      ),
    ),
    remove: vi.fn(async (keys: Keys) => {
      for (const key of keysOf(keys)) {
        data.delete(key);
      }
    }),
    set: vi.fn(async (items: Readonly<Record<string, unknown>>) => {
      for (const [key, value] of Object.entries(items)) {
        data.set(key, value);
      }
    }),
  };
};
const ignore = { addListener: () => undefined };

type InstalledListener = (details: Readonly<{ reason: string }>) => unknown;

/** A port the popup holds to the worker, as Chrome hands it over */
type Port = Readonly<{
  disconnect: () => void;
  name: string;
  onDisconnect: Readonly<{ addListener: (listener: () => void) => void }>;
  onMessage: Readonly<{
    addListener: (listener: (message: unknown) => void) => void;
  }>;
  post: (message: unknown) => void;
  sender: Readonly<{ id: string }>;
}>;
const connectListeners: Array<(port: Port) => void> = [];
/** Every port a test opened, closed after it */
const ports: Array<Port> = [];

/** The popup opening: a port to the worker, from `sender` */
const connectPopup = (sender = 'self', name = 'popup'): Port => {
  const onMessage: Array<(message: unknown) => void> = [];
  const onDisconnect: Array<() => void> = [];
  const port: Port = {
    disconnect: () => {
      for (const listener of onDisconnect) {
        listener();
      }
    },
    name,
    onDisconnect: { addListener: (listener) => onDisconnect.push(listener) },
    onMessage: { addListener: (listener) => onMessage.push(listener) },
    post: (message) => {
      for (const listener of onMessage) {
        listener(message);
      }
    },
    sender: { id: sender },
  };
  for (const listener of connectListeners) {
    listener(port);
  }
  ports.push(port);
  return port;
};
const installedListeners: Array<InstalledListener> = [];

const NETFLIX_ID = {
  domain: '.netflix.com',
  httpOnly: true,
  name: 'NetflixId',
  path: '/',
  sameSite: 'lax',
  secure: true,
  value: 'session-value',
};

type TabListener = (id: number, change: Readonly<{ status?: string }>) => void;
const tabListeners = new Set<TabListener>();

/** Each tab's site storage, as the read in it sees `localStorage` */
type Site = Readonly<Record<string, unknown>> | 'unreadable';
const sites = new Map<number, Site>();
let nextTabId = 100;
/** What a tab opened for the read holds once it loads; null never loads */
let openedSite: Site | null = {};

const storageOf = (items: Readonly<Record<string, unknown>>) => {
  const keys = Object.keys(items);
  return {
    getItem: (key: string) =>
      key in items ? JSON.stringify(items[key]) : null,
    key: (index: number) => keys[index] ?? null,
    length: keys.length,
  };
};

const tabs = {
  create: vi.fn(async () => {
    const id = nextTabId++;
    const site = openedSite;
    if (site) {
      sites.set(id, site);
      // Loads on its own, after the worker starts listening
      setTimeout(() => {
        for (const listener of tabListeners) {
          listener(id, { status: 'complete' });
        }
      }, 0);
    }
    return { id };
  }),
  get: vi.fn(async (id: number) => ({ id, status: 'loading' })),
  onUpdated: {
    addListener: (listener: TabListener) => tabListeners.add(listener),
    removeListener: (listener: TabListener) => tabListeners.delete(listener),
  },
  query: vi.fn(async (): Promise<ReadonlyArray<{ id: number }>> => []),
  remove: vi.fn(async (id: number) => {
    sites.delete(id);
  }),
};

/** Runs the worker's function as Chrome would, against the tab's storage */
const scripting = {
  executeScript: vi.fn(
    async ({
      args = [],
      func,
      target,
    }: Readonly<{
      args?: ReadonlyArray<unknown>;
      func: (...args: ReadonlyArray<unknown>) => unknown;
      target: Readonly<{ tabId: number }>;
    }>) => {
      const site = sites.get(target.tabId);
      if (!site || site === 'unreadable') {
        throw new Error('Cannot access contents of the page');
      }
      vi.stubGlobal('localStorage', storageOf(site));
      try {
        // Chrome waits for an async function's answer
        return [{ result: await func(...args) }];
      } finally {
        vi.stubGlobal('localStorage', undefined);
      }
    },
  ),
};

type StorageListener = (
  changes: Readonly<Record<string, Readonly<{ newValue?: unknown }>>>,
  area: string,
) => void;
const storageListeners: Array<StorageListener> = [];
/** Chrome telling the worker a stored key changed */
const changed = async (area: string, key: string) => {
  for (const listener of storageListeners) {
    listener({ [key]: {} }, area);
  }
  for (let turn = 0; turn < 5; turn++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

const chrome = {
  action: {
    openPopup: vi.fn(async () => undefined),
    setBadgeBackgroundColor: vi.fn(async () => undefined),
    setBadgeText: vi.fn(async (_details: unknown) => undefined),
    setBadgeTextColor: vi.fn(async () => undefined),
    setIcon: vi.fn(async () => undefined),
    setTitle: vi.fn(async (_details: unknown) => undefined),
  },
  cookies: { getAll: vi.fn(async (): Promise<unknown[]> => []) },
  runtime: {
    getManifest: () => ({ version: '0.1.0' }),
    id: 'self',
    onConnect: {
      addListener: (listener: (port: Port) => void) =>
        connectListeners.push(listener),
    },
    onInstalled: {
      addListener: (listener: InstalledListener) =>
        installedListeners.push(listener),
    },
    onMessage: {
      addListener: (listener: Listener) => listeners.internal.push(listener),
    },
    onMessageExternal: {
      addListener: (listener: Listener) => listeners.external.push(listener),
    },
    onStartup: ignore,
  },
  scripting,
  storage: {
    local: area(),
    onChanged: {
      addListener: (listener: StorageListener) =>
        storageListeners.push(listener),
    },
    session: area(),
  },
  tabs,
};

const fetchMock = vi.fn();

beforeAll(async () => {
  vi.stubGlobal('chrome', chrome);
  vi.stubGlobal('navigator', {
    locks: { request: (_name: string, run: () => unknown) => run() },
    userAgent: 'Test Browser',
  });
  await import(
    new URL('../../../../extension/background.js', import.meta.url).href
  );
});

beforeEach(() => {
  vi.stubGlobal('chrome', chrome);
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  chrome.cookies.getAll.mockReset();
  chrome.cookies.getAll.mockResolvedValue([]);
  sites.clear();
  openedSite = {};
  tabs.create.mockClear();
  tabs.remove.mockClear();
  tabs.query.mockReset();
  tabs.query.mockResolvedValue([]);
  scripting.executeScript.mockClear();
  for (const storage of [chrome.storage.local, chrome.storage.session]) {
    storage.data.clear();
    storage.get.mockClear();
    storage.remove.mockClear();
    storage.set.mockClear();
  }
});

/** Lets the worker's async replies settle */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const fromSite = (origin: string, message: unknown) => {
  const sendResponse = vi.fn();
  const [listener] = listeners.external;
  const async = listener?.(message, { origin }, sendResponse);
  return { async, sendResponse };
};

/** A message from the extension's own popup */
const fromPopup = async (message: unknown) => {
  const sendResponse = vi.fn();
  const async = listeners.internal[0]?.(message, { id: 'self' }, sendResponse);
  // A read in a tab takes a few turns (the tab loads, the script runs)
  for (let turn = 0; turn < 20 && !sendResponse.mock.calls.length; turn++) {
    await settle();
  }
  return { async, sendResponse };
};

describe('the worker and the sites', () => {
  it('answers www.tvseri.es’s ping at once', () => {
    const { async, sendResponse } = fromSite('https://www.tvseri.es', {
      type: 'ping',
    });
    expect(async).toBe(false);
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ installed: true }),
    );
  });

  it('never answers localhost, nor keeps a request from it', async () => {
    const ping = fromSite('http://localhost:3000', { type: 'ping' });
    const link = fromSite('http://localhost:3000', {
      code: '4829',
      service: 'netflix',
      type: 'link',
    });
    await settle();
    expect(ping.async).toBe(false);
    expect(ping.sendResponse).not.toHaveBeenCalled();
    expect(link.sendResponse).not.toHaveBeenCalled();
    expect(chrome.storage.session.set).not.toHaveBeenCalled();
  });

  it('never answers any other site', () => {
    const { async, sendResponse } = fromSite('https://evil.example', {
      type: 'ping',
    });
    expect(async).toBe(false);
    expect(sendResponse).not.toHaveBeenCalled();
  });

  it('sends the session at Continue to its own site, whatever the message names', async () => {
    chrome.cookies.getAll.mockResolvedValue([NETFLIX_ID]);
    fetchMock.mockResolvedValue(Response.json({ ok: true, profile: 'Alex' }));
    const { sendResponse } = await fromPopup({
      code: '4829',
      origin: 'http://localhost:3000',
      service: 'netflix',
      type: 'link',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://www.tvseri.es/api/connections/netflix/link',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(sendResponse).toHaveBeenCalledWith({ ok: true, profile: 'Alex' });
  });
});

describe('the consent screen’s check', () => {
  const CHECK = { code: '4829', service: 'netflix', type: 'check' };

  it('asks the site whose account the code links to, sending no session', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ ok: true, username: 'nightowl' }),
    );
    const { async, sendResponse } = await fromPopup(CHECK);
    expect(async).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://www.tvseri.es/api/connections/netflix/link/check',
      expect.objectContaining({
        body: JSON.stringify({ code: '4829' }),
        method: 'POST',
      }),
    );
    expect(chrome.cookies.getAll).not.toHaveBeenCalled();
    expect(chrome.storage.local.set).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith({
      ok: true,
      username: 'nightowl',
    });
  });

  it.each([
    [
      Response.json({ ok: false, reason: 'bad-code' }, { status: 404 }),
      'bad-code',
    ],
    [
      Response.json({ ok: false, reason: 'rate-limited' }, { status: 429 }),
      'rate-limited',
    ],
    [new Response('<html>', { status: 502 }), 'unavailable'],
    // An account the site can't name is no answer
    [Response.json({ ok: true, username: 7 }), 'unavailable'],
  ])('says why it can’t name the account: %#', async (answer, reason) => {
    fetchMock.mockResolvedValue(answer);
    const { sendResponse } = await fromPopup(CHECK);
    expect(sendResponse).toHaveBeenCalledWith({ ok: false, reason });
  });

  it('says unavailable when the site can’t be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const { sendResponse } = await fromPopup(CHECK);
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('checks nothing for a malformed code, an unknown service or another sender', async () => {
    for (const [message, sender] of [
      [{ ...CHECK, code: '48' }, { id: 'self' }],
      [{ ...CHECK, service: 'hulu' }, { id: 'self' }],
      [CHECK, { id: 'someone-else' }],
    ] as const) {
      const sendResponse = vi.fn();
      expect(listeners.internal[0]?.(message, sender, sendResponse)).toBe(
        false,
      );
    }
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('a link from the popup’s Continue', () => {
  const LINK = { code: '4829', service: 'netflix', type: 'link' };
  const request = (code: string) => ({
    at: Date.now(),
    code,
    service: 'netflix',
  });
  const linked = () =>
    (
      chrome.storage.local.data.get('results') as
        | Readonly<Record<string, Readonly<Record<string, unknown>>>>
        | undefined
    )?.['https://www.tvseri.es']?.netflix;

  it('drops the site’s request once its code links, as the popup may have closed', async () => {
    chrome.storage.session.data.set('pending', request('4829'));
    chrome.cookies.getAll.mockResolvedValue([NETFLIX_ID]);
    fetchMock.mockResolvedValue(Response.json({ ok: true, profile: 'Alex' }));
    await fromPopup(LINK);
    expect(chrome.storage.session.data.has('pending')).toBe(false);
  });

  it('keeps a newer request with another code', async () => {
    chrome.storage.session.data.set('pending', request('1111'));
    chrome.cookies.getAll.mockResolvedValue([NETFLIX_ID]);
    fetchMock.mockResolvedValue(Response.json({ ok: true, profile: 'Alex' }));
    await fromPopup(LINK);
    expect(chrome.storage.session.data.get('pending')).toMatchObject({
      code: '1111',
    });
  });

  it('keeps the request after a failed link, to try again', async () => {
    chrome.storage.session.data.set('pending', request('4829'));
    await fromPopup(LINK);
    expect(chrome.storage.session.data.get('pending')).toMatchObject({
      code: '4829',
    });
  });

  it('keeps an earlier link when a new one fails, and keeps why for the popup', async () => {
    chrome.storage.local.data.set('results', {
      'https://www.tvseri.es': { netflix: { ok: true, profile: 'Alex' } },
    });
    const { sendResponse } = await fromPopup(LINK);
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      reason: 'signed-out',
    });
    expect(linked()).toEqual({ ok: true, profile: 'Alex' });
    expect(chrome.storage.session.data.get('failed:netflix')).toBe(
      'signed-out',
    );
  });

  it('keeps why when the site can’t be reached', async () => {
    chrome.cookies.getAll.mockResolvedValue([NETFLIX_ID]);
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await fromPopup(LINK);
    expect(chrome.storage.session.data.get('failed:netflix')).toBe(
      'unavailable',
    );
  });

  it('forgets an earlier failure once it links', async () => {
    chrome.storage.session.data.set('failed:netflix', 'signed-out');
    chrome.cookies.getAll.mockResolvedValue([NETFLIX_ID]);
    fetchMock.mockResolvedValue(Response.json({ ok: true, profile: 'Alex' }));
    await fromPopup(LINK);
    expect(linked()).toEqual({ ok: true, profile: 'Alex' });
    expect(chrome.storage.session.data.has('failed:netflix')).toBe(false);
  });
});

describe('a Disney+ link, renewed in the site’s own tab', () => {
  const LINK = { code: '4829', service: 'disney', type: 'link' };
  const CLIENT = 'disney-svod-3d9324fc';
  const RENEWAL = 'https://disney.api.edge.bamgrid.com/graph/v1/device/graphql';
  const base64url = (text: string) => Buffer.from(text).toString('base64url');
  /** A token as Disney+ issues them: a JWT, its `iat` in seconds */
  const token = (iat: number, more: Readonly<Record<string, unknown>> = {}) =>
    `${base64url('{"alg":"none"}')}.${base64url(JSON.stringify({ iat, ...more }))}.sig`;
  const signIn = (client: string, iat: number, profile?: string) => ({
    [`__bam_sdk_access--${client}_prod`]: {
      context: { refreshToken: token(iat) },
    },
    ...(profile
      ? {
          [`__bam_sdk_session_info--${client}_prod`]: {
            profile: { id: profile },
          },
        }
      : {}),
  });
  /** The renewal's answer, as the research recorded it (30 Nov 2026) */
  const renewed = (
    over: Partial<{ expiresIn: number | null; kids: boolean }> = {},
  ) => ({
    data: { refreshToken: { activeSession: { sessionId: 'session-1' } } },
    extensions: {
      sdk: {
        session: {
          location: { countryCode: 'GB' },
          profile: { id: 'mine', kidsModeEnabled: over.kids ?? false },
        },
        token: {
          accessToken: 'access-new',
          expiresIn: over.expiresIn === undefined ? 14_400 : over.expiresIn,
          refreshToken: 'refresh-new',
        },
      },
    },
  });
  let renewal: () => Response;
  const callTo = (url: string) =>
    fetchMock.mock.calls.find(([called]) => called === url);
  const sent = () =>
    JSON.parse(
      String(
        callTo('https://www.tvseri.es/api/connections/disney/link')?.[1]?.body,
      ),
    ) as Readonly<{ storage?: Readonly<Record<string, unknown>> }>;
  const renewedWith = () =>
    JSON.parse(String(callTo(RENEWAL)?.[1]?.body)) as Readonly<{
      variables: Readonly<{ input: Readonly<{ refreshToken: string }> }>;
    }>;

  // A fresh answer per call: a body reads once
  beforeEach(() => {
    renewal = () => Response.json(renewed());
    fetchMock.mockImplementation(async (url: string) =>
      url === RENEWAL
        ? renewal()
        : Response.json({ ok: true, profile: 'Alex' }),
    );
  });

  // Its expiry is the token's own: the server reads it, not this clock
  it('renews the sign-in in the tab and sends only the access token and what it says of the session', async () => {
    openedSite = signIn(CLIENT, 1_000, 'mine');
    const { sendResponse } = await fromPopup(LINK);
    expect(sendResponse).toHaveBeenCalledWith({ ok: true, profile: 'Alex' });
    expect(sent().storage).toEqual({
      accessToken: 'access-new',
      country: 'GB',
      kids: false,
      profileId: 'mine',
    });
    // The refresh token, old or new, never leaves the tab
    const body = JSON.stringify(sent());
    expect(body).not.toContain(token(1_000));
    expect(body).not.toContain('refresh-new');
  });

  it('renews as the web app does: its public key, the operation and its client', async () => {
    openedSite = signIn(CLIENT, 1_000, 'mine');
    await fromPopup(LINK);
    const headers = new Headers(callTo(RENEWAL)?.[1]?.headers);
    expect(headers.get('authorization')).toMatch(/^ZGlzbmV5JmJyb3dzZXIm/);
    expect(headers.get('x-disney-identity-operation')).toBe('refreshToken');
    expect(headers.get('x-bamsdk-client-id')).toBe(CLIENT);
    expect(headers.get('x-disney-identity-client-id')).toBe(
      'DTCI-DISNEYPLUS.WEB',
    );
    expect(renewedWith().variables.input.refreshToken).toBe(token(1_000));
  });

  it('says what the renewal said of a kids profile', async () => {
    openedSite = signIn(CLIENT, 1_000, 'mine');
    renewal = () => Response.json(renewed({ kids: true }));
    await fromPopup(LINK);
    expect(sent().storage).toMatchObject({ kids: true });
  });

  // A guessed `kids: false` would pass a kids profile's catalogue for the
  // market's: the stored session answers what the renewal leaves out
  it('takes the stored session’s kids flag and country when the renewal omits them', async () => {
    openedSite = {
      ...withStoredToken(60, {
        location: { countryCode: 'NL' },
        profile: { id: 'mine', kidsModeEnabled: true },
      }),
    };
    renewal = () =>
      Response.json({
        extensions: { sdk: { token: { accessToken: 'access-new' } } },
      });
    await fromPopup(LINK);
    expect(sent().storage).toMatchObject({ country: 'NL', kids: true });
  });

  it('says Disney+ didn’t answer when the renewal omits them and the session never said', async () => {
    openedSite = signIn(CLIENT, 1_000, 'mine');
    renewal = () =>
      Response.json({
        extensions: { sdk: { token: { accessToken: 'access-new' } } },
      });
    const { sendResponse } = await fromPopup(LINK);
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      reason: 'test-read-failed',
    });
  });

  /** Signed in, the site's own access token beside its refresh token */
  const withStoredToken = (
    secondsLeft: number,
    session: Readonly<Record<string, unknown>> = {
      location: { countryCode: 'NL' },
      profile: { id: 'mine', kidsModeEnabled: false },
    },
  ) => ({
    [`__bam_sdk_access--${CLIENT}_prod`]: {
      context: {
        refreshToken: token(1_000),
        token: token(1, { exp: Math.floor(Date.now() / 1000) + secondsLeft }),
      },
    },
    [`__bam_sdk_session_info--${CLIENT}_prod`]: session,
  });

  // No renewal needed: the site's own has long enough left for a sync
  it('hands over the site’s own token while it has half an hour left, renewing nothing', async () => {
    openedSite = withStoredToken(2 * 3600);
    await fromPopup(LINK);
    expect(callTo(RENEWAL)).toBeUndefined();
    expect(sent().storage).toEqual({
      accessToken: token(1, {
        exp: Math.floor(Date.now() / 1000) + 2 * 3600,
      }),
      country: 'NL',
      kids: false,
      profileId: 'mine',
    });
  });

  it('renews a stored token with less than half an hour left', async () => {
    openedSite = withStoredToken(20 * 60);
    await fromPopup(LINK);
    expect(callTo(RENEWAL)).toBeDefined();
    expect(sent().storage).toMatchObject({ accessToken: 'access-new' });
  });

  // Without both, a kids profile's catalogue could pass for the market's
  it('renews when the site’s session doesn’t say its country and kids flag', async () => {
    openedSite = withStoredToken(2 * 3600, { profile: { id: 'mine' } });
    await fromPopup(LINK);
    expect(callTo(RENEWAL)).toBeDefined();
  });

  it('renews the sign-in under its own client, not a newer one of another client', async () => {
    openedSite = {
      ...signIn('disney-svod-00000000', 2_000, 'someone-else'),
      ...signIn(CLIENT, 1_000, 'mine'),
    };
    await fromPopup(LINK);
    expect(renewedWith().variables.input.refreshToken).toBe(token(1_000));
    expect(sent().storage).toMatchObject({ profileId: 'mine' });
  });

  it('without that client’s keys, renews the newest sign-in with its own profile', async () => {
    openedSite = {
      ...signIn('disney-svod-aaaaaaaa', 2_000, 'newer'),
      ...signIn('disney-svod-bbbbbbbb', 1_000, 'older'),
    };
    await fromPopup(LINK);
    expect(renewedWith().variables.input.refreshToken).toBe(token(2_000));
    expect(sent().storage).toMatchObject({ profileId: 'newer' });
  });

  // The key format is read off the site, not documented: a session key
  // that doesn't share the token's suffix still names the profile
  it('takes the client’s profile when its key doesn’t share the token’s suffix', async () => {
    openedSite = {
      [`__bam_sdk_access--${CLIENT}_prod`]: {
        context: { refreshToken: token(1_000) },
      },
      [`__bam_sdk_session_info--${CLIENT}`]: { profile: { id: 'mine' } },
    };
    await fromPopup(LINK);
    expect(sent().storage).toMatchObject({ profileId: 'mine' });
  });

  it('asks for a profile when signed in without one picked, sending only why', async () => {
    openedSite = signIn(CLIENT, 1_000);
    const { sendResponse } = await fromPopup(LINK);
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      reason: 'no-profile',
    });
    expect(sent()).toEqual({ code: '4829', cookies: [], failed: 'no-profile' });
  });

  it('is signed out with no sign-in stored', async () => {
    const { sendResponse } = await fromPopup(LINK);
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      reason: 'signed-out',
    });
  });

  // The server hears a renewal that failed in the browser: why, no session
  it('is signed out when Disney+ refuses the refresh token, telling tvseri.es only that', async () => {
    openedSite = signIn(CLIENT, 1_000, 'mine');
    renewal = () =>
      Response.json({
        data: null,
        errors: [{ extensions: { code: 'token.service.invalid.grant' } }],
      });
    const { sendResponse } = await fromPopup(LINK);
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      reason: 'signed-out',
    });
    expect(sent()).toEqual({ code: '4829', cookies: [], failed: 'signed-out' });
    expect(JSON.stringify(sent())).not.toContain(token(1_000));
  });

  // A refused app key or version answers every member alike
  it.each([
    [
      'the app’s key refused',
      () =>
        Response.json(
          {
            errors: [
              { extensions: { code: 'token.service.unauthorized.client' } },
            ],
          },
          { status: 401 },
        ),
    ],
    ['no answer to read', () => new Response('<html>', { status: 502 })],
    // Given up after 10 seconds, within the link's own wait
    [
      'a renewal that never answered',
      () => {
        throw new DOMException('The operation timed out.', 'TimeoutError');
      },
    ],
  ])('says Disney+ didn’t answer for %s', async (_, answer) => {
    openedSite = signIn(CLIENT, 1_000, 'mine');
    renewal = answer;
    const { sendResponse } = await fromPopup(LINK);
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      reason: 'test-read-failed',
    });
    expect(sent()).toEqual({
      code: '4829',
      cookies: [],
      failed: 'test-read-failed',
    });
  });

  it('says Disney+ didn’t load when its tab can’t be read (it left the site), and closes the tab', async () => {
    openedSite = 'unreadable';
    const { sendResponse } = await fromPopup(LINK);
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      reason: 'site-not-loaded',
    });
    const opened = await tabs.create.mock.results[0]?.value;
    expect(tabs.remove).toHaveBeenCalledWith(opened.id);
    expect(sent()).toEqual({
      code: '4829',
      cookies: [],
      failed: 'site-not-loaded',
    });
    expect(chrome.storage.session.data.get('failed:disney')).toBe(
      'site-not-loaded',
    );
  });

  it('says Disney+ didn’t load when its tab never finishes loading', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      openedSite = null;
      const sendResponse = vi.fn();
      listeners.internal[0]?.(LINK, { id: 'self' }, sendResponse);
      await vi.advanceTimersByTimeAsync(12_000);
      expect(sendResponse).toHaveBeenCalledWith({
        ok: false,
        reason: 'site-not-loaded',
      });
      expect(tabs.remove).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('renews in an open disneyplus.com tab where it is, opening none', async () => {
    tabs.query.mockResolvedValue([{ id: 7 }]);
    sites.set(7, signIn(CLIENT, 1_000, 'mine'));
    await fromPopup(LINK);
    expect(tabs.create).not.toHaveBeenCalled();
    expect(sent().storage).toMatchObject({ profileId: 'mine' });
  });

  // The code is spent by the first POST: a second would read as a bad code
  it('opens one tab and posts once for a Continue pressed again during the link', async () => {
    openedSite = signIn(CLIENT, 1_000, 'mine');
    const first = vi.fn();
    const second = vi.fn();
    listeners.internal[0]?.(LINK, { id: 'self' }, first);
    listeners.internal[0]?.(LINK, { id: 'self' }, second);
    for (let turn = 0; turn < 20 && !second.mock.calls.length; turn++) {
      await settle();
    }
    expect(tabs.create).toHaveBeenCalledTimes(1);
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        String(url).endsWith('/connections/disney/link'),
      ),
    ).toHaveLength(1);
    expect(first).toHaveBeenCalledWith({ ok: true, profile: 'Alex' });
    expect(second).toHaveBeenCalledWith({ ok: true, profile: 'Alex' });
  });

  it('closes a tab an earlier read left open before it opens another', async () => {
    chrome.storage.session.data.set('readTab', 55);
    openedSite = signIn(CLIENT, 1_000, 'mine');
    await fromPopup(LINK);
    expect(tabs.remove).toHaveBeenCalledWith(55);
    expect(tabs.remove.mock.invocationCallOrder[0]).toBeLessThan(
      tabs.create.mock.invocationCallOrder[0] ?? 0,
    );
    expect(chrome.storage.session.data.has('readTab')).toBe(false);
  });
});

describe('Sync now from the site', () => {
  const SYNC = { code: '4829', service: 'disney', type: 'sync' };
  const RENEWAL = 'https://disney.api.edge.bamgrid.com/graph/v1/device/graphql';
  /** Signed in on disneyplus.com, the profile picked */
  const SIGNED_IN = {
    '__bam_sdk_access--disney-svod-3d9324fc_prod': {
      context: { refreshToken: 'eyJrefresh' },
    },
    '__bam_sdk_session_info--disney-svod-3d9324fc_prod': {
      profile: { id: 'mine' },
    },
  };
  const RENEWED = {
    extensions: {
      sdk: {
        session: {
          location: { countryCode: 'GB' },
          profile: { kidsModeEnabled: false },
        },
        token: { accessToken: 'access-new', expiresIn: 14_400 },
      },
    },
  };
  const LINKED = { ok: true, profile: 'Alex', username: 'nightowl' };
  const linkedAs = (result: Readonly<Record<string, unknown>> = LINKED) =>
    chrome.storage.local.data.set('results', {
      'https://www.tvseri.es': { disney: result },
    });
  const answers = (username = 'nightowl') =>
    fetchMock.mockImplementation(async (url: string) => {
      if (url === RENEWAL) {
        return Response.json(RENEWED);
      }
      return url.endsWith('/link/check')
        ? Response.json({ ok: true, username })
        : Response.json({ ok: true, profile: 'Alex' });
    });
  const posted = () =>
    fetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith('/connections/disney/link'),
    );
  const sync = async () => {
    const reply = fromSite('https://www.tvseri.es', SYNC);
    for (let turn = 0; turn < 20; turn++) {
      await settle();
    }
    return reply;
  };

  beforeEach(() => {
    openedSite = SIGNED_IN;
    chrome.action.openPopup.mockClear();
  });

  it('syncs at once for the account this browser linked it to, the popup showing it', async () => {
    linkedAs();
    answers();
    const { async, sendResponse } = await sync();
    expect(async).toBe(true);
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      reason: 'syncing',
    });
    expect(chrome.action.openPopup).toHaveBeenCalled();
    expect(posted()).toHaveLength(1);
    // Done: the request goes, the site hears it linked
    expect(chrome.storage.session.data.has('pending')).toBe(false);
    expect(chrome.storage.session.data.get('outcomes')).toMatchObject({
      4829: { phase: 'linked' },
    });
  });

  it('checks the code without spending it, then links once', async () => {
    linkedAs();
    answers();
    await sync();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://www.tvseri.es/api/connections/disney/link/check',
      RENEWAL,
      'https://www.tvseri.es/api/connections/disney/link',
      // Linked: the site's word on its services, for the popup and the icon
      'https://www.tvseri.es/settings/connections',
    ]);
  });

  // A code someone else minted would hand this browser's session to them
  it('asks for Continue when the code links to another account', async () => {
    linkedAs();
    answers('someone-else');
    const { sendResponse } = await sync();
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      reason: 'pending-consent',
    });
    expect(posted()).toHaveLength(0);
    expect(chrome.storage.session.data.get('pending')).toMatchObject({
      code: '4829',
      service: 'disney',
      sync: true,
    });
    expect(chrome.storage.session.data.get('pending')).not.toHaveProperty(
      'quiet',
    );
  });

  // Linked before 0.5.4 kept no account: Continue once, then never again
  it.each([
    ['never linked here', undefined],
    ['linked by an older version', { ok: true, profile: 'Alex' }],
  ])('asks for Continue when %s, checking nothing', async (_, result) => {
    if (result) {
      linkedAs(result);
    }
    answers();
    const { sendResponse } = await sync();
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      reason: 'pending-consent',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the account a Continue linked to, for the next Sync now', async () => {
    chrome.cookies.getAll.mockResolvedValue([NETFLIX_ID]);
    fetchMock.mockResolvedValue(Response.json({ ok: true, profile: 'Alex' }));
    await fromPopup({
      code: '4829',
      service: 'netflix',
      type: 'link',
      username: 'nightowl',
    });
    expect(
      (
        chrome.storage.local.data.get('results') as Readonly<
          Record<string, Readonly<Record<string, unknown>>>
        >
      )['https://www.tvseri.es']?.netflix,
    ).toEqual(LINKED);
  });

  it('asks for Continue after all when the sync fails, saying why', async () => {
    linkedAs();
    // Signed out of Disney+ meanwhile
    openedSite = {};
    answers();
    await sync();
    expect(chrome.storage.session.data.get('pending')).toMatchObject({
      code: '4829',
      sync: true,
    });
    expect(chrome.storage.session.data.get('pending')).not.toHaveProperty(
      'quiet',
    );
    expect(chrome.storage.session.data.get('failed:disney')).toBe('signed-out');
    expect(chrome.storage.session.data.get('outcomes')).toMatchObject({
      4829: { phase: 'failed', reason: 'signed-out' },
    });
  });

  it('says it is sending while it runs, and badges nothing', async () => {
    linkedAs();
    let answer: (response: Response) => void = () => undefined;
    fetchMock.mockImplementation((url: string) => {
      if (url === RENEWAL) {
        return Promise.resolve(Response.json(RENEWED));
      }
      if (url.endsWith('/link/check')) {
        return Promise.resolve(
          Response.json({ ok: true, username: 'nightowl' }),
        );
      }
      // The site's services, asked once it links: no answer to keep
      return url.endsWith('/link')
        ? new Promise((resolve) => {
            answer = resolve;
          })
        : Promise.resolve(new Response('', { status: 502 }));
    });
    chrome.action.setBadgeText.mockClear();
    chrome.action.setTitle.mockClear();
    await sync();
    await changed('session', 'pending');
    const { sendResponse } = fromSite('https://www.tvseri.es', {
      code: '4829',
      type: 'request-state',
    });
    for (let turn = 0; turn < 5 && !sendResponse.mock.calls.length; turn++) {
      await settle();
    }
    expect(sendResponse).toHaveBeenCalledWith({
      phase: 'sending',
      state: 'waiting',
    });
    expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ text: '' });
    expect(chrome.action.setTitle).toHaveBeenLastCalledWith({
      title: 'tvseri.es · Syncing Disney+',
    });
    answer(Response.json({ ok: true, profile: 'Alex' }));
    await settle();
  });

  // A cookie service syncs on the server: its session goes only at Continue
  it('never syncs a service that syncs by itself', async () => {
    chrome.storage.local.data.set('results', {
      'https://www.tvseri.es': { netflix: LINKED },
    });
    answers();
    const { async, sendResponse } = fromSite('https://www.tvseri.es', {
      ...SYNC,
      service: 'netflix',
    });
    await settle();
    expect(async).toBe(false);
    expect(sendResponse).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(chrome.storage.session.data.has('pending')).toBe(false);
  });

  it('never syncs for another site', async () => {
    linkedAs();
    answers();
    const { sendResponse } = fromSite('https://evil.example', SYNC);
    await settle();
    expect(sendResponse).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('the site asking after its request', () => {
  const FIVE_MINUTES = 5 * 60_000;

  const stateOf = async (code: string) => {
    const { sendResponse } = fromSite('https://www.tvseri.es', {
      code,
      type: 'request-state',
    });
    for (let turn = 0; turn < 5 && !sendResponse.mock.calls.length; turn++) {
      await settle();
    }
    return sendResponse.mock.calls[0]?.[0];
  };

  const handOver = async (code: string, service = 'netflix') => {
    fromSite('https://www.tvseri.es', { code, service, type: 'link' });
    await settle();
    await settle();
  };

  it('hears a request the popup declined as declined', async () => {
    chrome.storage.session.data.set('outcomes', {
      '1357': { at: Date.now(), phase: 'declined' },
    });
    expect(await stateOf('1357')).toMatchObject({ state: 'declined' });
  });

  // A code lives five minutes: a record older than that is about another code
  it('forgets a decline older than a code’s life', async () => {
    chrome.storage.session.data.set('outcomes', {
      '1357': { at: Date.now() - FIVE_MINUTES, phase: 'declined' },
    });
    expect(await stateOf('1357')).toMatchObject({ state: 'gone' });
  });

  it('waits on a new request that repeats a declined code’s digits', async () => {
    chrome.storage.session.data.set('outcomes', {
      '1357': { at: Date.now(), phase: 'declined' },
    });
    await handOver('1357');
    expect(await stateOf('1357')).toMatchObject({ state: 'waiting' });
  });

  // The card's code ran out: the popup tells that apart from a Cancel
  it('keeps a request the site gave up on as expired as gone', async () => {
    await handOver('4829');
    fromSite('https://www.tvseri.es', {
      code: '4829',
      expired: true,
      type: 'cancel',
    });
    await settle();
    await settle();
    expect(chrome.storage.session.data.has('pending')).toBe(false);
    expect(chrome.storage.session.data.get('outcomes')).toMatchObject({
      '4829': { phase: 'gone' },
    });
    expect(await stateOf('4829')).toEqual({ phase: 'gone', state: 'gone' });
  });

  it('keeps nothing for a plain Cancel from the site', async () => {
    await handOver('4829');
    fromSite('https://www.tvseri.es', { code: '4829', type: 'cancel' });
    await settle();
    await settle();
    expect(chrome.storage.session.data.get('outcomes')).toEqual({});
  });

  /** Ends a link a test left running, so the next test starts clean */
  let finishLink: (() => void) | null = null;
  afterEach(async () => {
    finishLink?.();
    finishLink = null;
    for (const port of ports.splice(0)) {
      port.disconnect();
    }
    for (let turn = 0; turn < 5; turn++) {
      await settle();
    }
  });

  /** The site of today (0.5.2's contract) reads only `state` */
  const todaysSite: ChromeRuntime = {
    sendMessage: (_id, message, reply) => {
      listeners.external[0]?.(
        message,
        { origin: 'https://www.tvseri.es' },
        reply,
      );
    },
  };

  const LINK = { code: '4829', service: 'netflix', type: 'link' };

  /** Each phase, reached as the viewer reaches it */
  const PHASES: ReadonlyArray<
    readonly [string, () => Promise<void>, Readonly<Record<string, unknown>>]
  > = [
    ['waiting', () => handOver('4829'), { phase: 'waiting', state: 'waiting' }],
    [
      'sending',
      async () => {
        await handOver('4829');
        chrome.cookies.getAll.mockResolvedValue([NETFLIX_ID]);
        fetchMock.mockReturnValue(
          new Promise((resolve) => {
            finishLink = () =>
              resolve(Response.json({ ok: false, reason: 'unavailable' }));
          }),
        );
        listeners.internal[0]?.(LINK, { id: 'self' }, () => undefined);
        await settle();
      },
      { phase: 'sending', state: 'waiting' },
    ],
    [
      'linked',
      async () => {
        await handOver('4829');
        chrome.cookies.getAll.mockResolvedValue([NETFLIX_ID]);
        fetchMock.mockResolvedValue(
          Response.json({ ok: true, profile: 'Alex' }),
        );
        await fromPopup(LINK);
      },
      { phase: 'linked', state: 'gone' },
    ],
    [
      'failed',
      async () => {
        await handOver('4829');
        await fromPopup(LINK);
      },
      { phase: 'failed', reason: 'signed-out', state: 'waiting' },
    ],
    [
      'declined',
      async () => {
        chrome.storage.session.data.set('outcomes', {
          '4829': { at: Date.now(), phase: 'declined' },
        });
      },
      { phase: 'declined', state: 'declined' },
    ],
    [
      'replaced',
      async () => {
        await handOver('4829');
        await handOver('7302', 'hbomax');
      },
      { phase: 'replaced', state: 'gone' },
    ],
    [
      'open',
      async () => {
        await handOver('4829');
        connectPopup().post({ showing: '4829' });
      },
      { phase: 'open', state: 'waiting' },
    ],
    ['gone', async () => undefined, { phase: 'gone', state: 'gone' }],
  ];

  it.each(PHASES)('answers %s', async (_phase, reach, answer) => {
    await reach();
    expect(await stateOf('4829')).toEqual(answer);
  });

  // The site reads every answer: its state as 0.5.2's, its phase
  it.each(PHASES)(
    'answers %s in words today’s site reads',
    async (_phase, reach, answer) => {
      await reach();
      expect(await readRequestState(todaysSite, 'self', '4829')).toEqual({
        reason: null,
        ...answer,
      });
    },
  );

  it('says every phase it has', async () => {
    const { REQUEST_PHASES } = (await import(
      new URL('../../../../extension/consent.js', import.meta.url).href
    )) as Readonly<{ REQUEST_PHASES: ReadonlyArray<string> }>;
    expect([...REQUEST_PHASES].sort()).toEqual(
      PHASES.map(([phase]) => phase).sort(),
    );
  });

  // The site can offer "Open it again" only once it knows the popup is gone
  it('waits again once the popup closes without a choice', async () => {
    await handOver('4829');
    const popup = connectPopup();
    popup.post({ showing: '4829' });
    popup.disconnect();
    expect(await stateOf('4829')).toMatchObject({ phase: 'waiting' });
  });

  it('hears only its own popup about what it shows', async () => {
    await handOver('4829');
    connectPopup('someone-else').post({ showing: '4829' });
    connectPopup('self', 'other').post({ showing: '4829' });
    expect(await stateOf('4829')).toMatchObject({ phase: 'waiting' });
  });

  // "Open it again" on the site sends the same code: the request keeps its
  // place and its time, as the code's life doesn't restart either
  it('keeps a request handed over again as it was', async () => {
    chrome.action.openPopup.mockClear();
    await handOver('4829');
    const first = chrome.storage.session.data.get('pending');
    await new Promise((resolve) => setTimeout(resolve, 5));
    await handOver('4829');
    expect(chrome.storage.session.data.get('pending')).toEqual(first);
    expect(chrome.action.openPopup).toHaveBeenCalledTimes(2);
  });
});

describe('the toolbar button', () => {
  const badge = () => chrome.action.setBadgeText.mock.lastCall?.[0];
  const title = () => chrome.action.setTitle.mock.lastCall?.[0];

  it('badges itself while a site request waits, naming it', async () => {
    chrome.storage.session.data.set('pending', {
      at: Date.now(),
      code: '4829',
      service: 'hbomax',
    });
    await changed('session', 'pending');
    expect(badge()).toEqual({ text: '1' });
    expect(title()).toEqual({ title: 'tvseri.es · Confirm HBO Max' });
    expect(chrome.action.setBadgeBackgroundColor).toHaveBeenLastCalledWith({
      color: '#00ffff',
    });
  });

  it('drops the badge with the request, saying what is connected again', async () => {
    chrome.storage.local.data.set('connections', {
      'https://www.tvseri.es': {
        at: 0,
        services: {
          netflix: { linked: true, problem: false, profile: null, words: '' },
        },
        signedIn: true,
      },
    });
    await changed('session', 'pending');
    expect(badge()).toEqual({ text: '' });
    expect(title()).toEqual({ title: 'tvseri.es · Netflix connected' });
    expect(chrome.action.setIcon).toHaveBeenLastCalledWith({
      path: expect.objectContaining({ 16: 'icons/active-16.png' }),
    });
  });

  // No alarms: the site's next question is what finds it stale
  it('drops a request past its code’s life when the site asks after it', async () => {
    chrome.storage.session.data.set('pending', {
      at: Date.now() - 5 * 60_000,
      code: '4829',
      service: 'netflix',
    });
    fromSite('https://www.tvseri.es', { code: '4829', type: 'request-state' });
    await settle();
    await settle();
    expect(chrome.storage.session.data.has('pending')).toBe(false);
    await changed('session', 'pending');
    expect(badge()).toEqual({ text: '' });
  });
});

describe('the member’s connections, from the site', () => {
  const ORIGIN = 'https://www.tvseri.es';
  const URL_ = `${ORIGIN}/settings/connections`;
  const LINKED = {
    linked: true,
    problem: false,
    profile: 'Robin',
    words: 'Syncing · Robin',
  };
  const NONE = Object.fromEntries(
    ['appletv', 'bbc', 'disney', 'hbomax', 'netflix', 'paramount', 'prime'].map(
      (id) => [id, { linked: false }],
    ),
  );
  const stored = () =>
    (
      chrome.storage.local.data.get('connections') as
        | Readonly<Record<string, Readonly<Record<string, unknown>>>>
        | undefined
    )?.[ORIGIN];
  const asked = () =>
    fetchMock.mock.calls.filter(([url]) => url === URL_).length;
  const answer = (
    services: Readonly<Record<string, unknown>>,
    account = 'member-1',
  ) => fetchMock.mockResolvedValue(Response.json({ account, services }));
  const askFromPopup = async () => {
    const sendResponse = vi.fn();
    const async = listeners.internal[0]?.(
      { type: 'connections' },
      { id: 'self' },
      sendResponse,
    );
    for (let turn = 0; turn < 10; turn++) {
      await settle();
    }
    return { async, sendResponse };
  };
  const ping = async () => {
    fromSite(ORIGIN, { type: 'ping' });
    for (let turn = 0; turn < 10; turn++) {
      await settle();
    }
  };

  it('asks the site with its cookie when the popup opens, and keeps the answer', async () => {
    answer({ ...NONE, netflix: LINKED });
    const { async, sendResponse } = await askFromPopup();
    expect(async).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      URL_,
      expect.objectContaining({ credentials: 'include' }),
    );
    expect(stored()).toMatchObject({
      services: { netflix: LINKED, prime: { linked: false } },
      signedIn: true,
    });
    expect(sendResponse).toHaveBeenCalledWith({ ok: true });
  });

  it('asks nothing for another extension', async () => {
    answer(NONE);
    const sendResponse = vi.fn();
    expect(
      listeners.internal[0]?.(
        { type: 'connections' },
        { id: 'someone-else' },
        sendResponse,
      ),
    ).toBe(false);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows another member’s services once they sign in on this browser', async () => {
    chrome.storage.local.data.set('connections', {
      [ORIGIN]: {
        account: 'member-1',
        at: 0,
        services: { ...NONE, bbc: LINKED, netflix: LINKED },
        signedIn: true,
      },
    });
    answer({ ...NONE, bbc: null, prime: LINKED }, 'member-2');
    await askFromPopup();
    expect(stored()).toMatchObject({
      account: 'member-2',
      // Never the last member's, even for one that didn't load
      services: { bbc: null, netflix: { linked: false }, prime: LINKED },
    });
  });

  // Only a 200 stands for the member's services: without a session seen,
  // this browser's own links show again (the toolbar's tests)
  it('drops the last member’s services on a 401', async () => {
    chrome.storage.local.data.set('connections', {
      [ORIGIN]: { at: 0, services: { netflix: LINKED }, signedIn: true },
    });
    fetchMock.mockResolvedValue(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    await askFromPopup();
    expect(stored()).toEqual({ at: expect.any(Number), signedIn: false });
  });

  it.each([
    [
      'an outage',
      () => fetchMock.mockResolvedValue(new Response('', { status: 502 })),
    ],
    ['no network', () => fetchMock.mockRejectedValue(new TypeError('offline'))],
    [
      'an answer that isn’t one',
      () => fetchMock.mockResolvedValue(Response.json({ nope: 1 })),
    ],
  ])('keeps what it knew after %s', async (_, fail) => {
    const known = { at: 0, services: { netflix: LINKED }, signedIn: true };
    chrome.storage.local.data.set('connections', { [ORIGIN]: known });
    fail();
    await askFromPopup();
    expect(stored()).toEqual(known);
  });

  it('keeps a service whose status didn’t load, and drops what it can’t read', async () => {
    chrome.storage.local.data.set('connections', {
      [ORIGIN]: {
        account: 'member-1',
        at: 0,
        services: { bbc: LINKED },
        signedIn: true,
      },
    });
    answer({
      ...NONE,
      bbc: null,
      hulu: LINKED,
      netflix: { linked: true, words: 7 },
    });
    await askFromPopup();
    const services = stored()?.services as Readonly<Record<string, unknown>>;
    expect(services.bbc).toEqual(LINKED);
    expect(services).not.toHaveProperty('hulu');
    expect(services.netflix).toBeNull();
  });

  it('asks again when a tvseri.es page pings it, at most once a minute', async () => {
    answer(NONE);
    await ping();
    expect(asked()).toBe(1);
    answer(NONE);
    await ping();
    expect(asked()).toBe(1);
  });

  it('asks once for questions that overlap', async () => {
    let resolve: (response: Response) => void = () => undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const first = askFromPopup();
    const second = askFromPopup();
    await settle();
    resolve(Response.json({ account: 'member-1', services: NONE }));
    await Promise.all([first, second]);
    expect(asked()).toBe(1);
  });

  it('asks again once a link lands', async () => {
    chrome.cookies.getAll.mockResolvedValue([NETFLIX_ID]);
    fetchMock.mockImplementation(async (url: string) =>
      url === URL_
        ? Response.json({
            account: 'member-1',
            services: { ...NONE, netflix: LINKED },
          })
        : Response.json({ ok: true, profile: 'Alex' }),
    );
    await fromPopup({ code: '4829', service: 'netflix', type: 'link' });
    for (let turn = 0; turn < 10; turn++) {
      await settle();
    }
    expect(asked()).toBe(1);
    expect(stored()).toMatchObject({ services: { netflix: LINKED } });
  });

  // An answer read before the link landed would miss it
  it('asks again after a link, even while an earlier question is out', async () => {
    let resolve: (response: Response) => void = () => undefined;
    chrome.cookies.getAll.mockResolvedValue([NETFLIX_ID]);
    fetchMock.mockImplementation((url: string) =>
      url === URL_ && asked() === 1
        ? new Promise((done) => {
            resolve = done;
          })
        : Promise.resolve(
            url === URL_
              ? Response.json({
                  account: 'member-1',
                  services: { ...NONE, netflix: LINKED },
                })
              : Response.json({ ok: true, profile: 'Alex' }),
          ),
    );
    const before = askFromPopup();
    await fromPopup({ code: '4829', service: 'netflix', type: 'link' });
    resolve(Response.json({ account: 'member-1', services: NONE }));
    await before;
    for (let turn = 0; turn < 10; turn++) {
      await settle();
    }
    expect(asked()).toBe(2);
    expect(stored()).toMatchObject({ services: { netflix: LINKED } });
  });

  it('asks as the browser starts and as it installs or updates', async () => {
    answer(NONE);
    await Promise.all(
      installedListeners.map((listener) => listener({ reason: 'update' })),
    );
    for (let turn = 0; turn < 10; turn++) {
      await settle();
    }
    expect(asked()).toBe(1);
  });
});

describe('the toolbar button, from the site’s answer', () => {
  const title = () => chrome.action.setTitle.mock.lastCall?.[0];
  const LINKED = {
    linked: true,
    problem: false,
    profile: null,
    words: 'Syncing',
  };

  it('lights up for a service linked from another computer', async () => {
    chrome.storage.local.data.set('connections', {
      'https://www.tvseri.es': {
        at: 0,
        services: { netflix: LINKED, prime: LINKED },
        signedIn: true,
      },
    });
    await changed('local', 'connections');
    expect(chrome.action.setIcon).toHaveBeenLastCalledWith({
      path: expect.objectContaining({ 16: 'icons/active-16.png' }),
    });
    expect(title()).toEqual({
      title: 'tvseri.es · Netflix, Prime Video connected',
    });
  });

  // Its cookie may not reach the site: then nothing is worse than 0.5.5
  it.each([
    ['no session seen', { at: 0, signedIn: false }],
    ['no answer yet', undefined],
  ])('shows this browser’s own links with %s, as before', async (_, answer) => {
    chrome.storage.local.data.set('results', {
      'https://www.tvseri.es': { netflix: { ok: true, profile: 'Alex' } },
    });
    if (answer) {
      chrome.storage.local.data.set('connections', {
        'https://www.tvseri.es': answer,
      });
    }
    await changed('local', 'connections');
    expect(chrome.action.setIcon).toHaveBeenLastCalledWith({
      path: expect.objectContaining({ 16: 'icons/active-16.png' }),
    });
    expect(title()).toEqual({ title: 'tvseri.es · Netflix linked' });
  });

  it('follows the site’s 200 over this browser’s own links', async () => {
    chrome.storage.local.data.set('results', {
      'https://www.tvseri.es': { netflix: { ok: true, profile: 'Alex' } },
    });
    chrome.storage.local.data.set('connections', {
      'https://www.tvseri.es': {
        at: 0,
        services: { netflix: { linked: false } },
        signedIn: true,
      },
    });
    await changed('local', 'connections');
    expect(chrome.action.setIcon).toHaveBeenLastCalledWith({
      path: expect.objectContaining({ 16: 'icons/idle-16.png' }),
    });
    expect(title()).toEqual({ title: 'tvseri.es' });
  });

  it('goes grey once the site says it was disconnected', async () => {
    chrome.storage.local.data.set('connections', {
      'https://www.tvseri.es': {
        at: 0,
        services: { netflix: { linked: false } },
        signedIn: true,
      },
    });
    await changed('local', 'connections');
    expect(chrome.action.setIcon).toHaveBeenLastCalledWith({
      path: expect.objectContaining({ 16: 'icons/idle-16.png' }),
    });
  });
});

describe('an update', () => {
  it('drops the consent record 0.3.1 and before kept', async () => {
    chrome.storage.local.data.set('consent', {
      netflix: { agreedAt: 1, version: 1 },
    });
    await Promise.all(
      installedListeners.map((listener) => listener({ reason: 'update' })),
    );
    expect(chrome.storage.local.data.has('consent')).toBe(false);
  });
});
