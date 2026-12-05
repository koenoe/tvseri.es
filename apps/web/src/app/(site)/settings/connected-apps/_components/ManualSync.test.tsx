// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ConnectionStatus } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrowserSupport } from '@/lib/extension/browserSupport';
import ServicePanel from './ServicePanel';

/**
 * Disney+, a manual-sync service: no nightly sync, so its card says when it
 * last synced and offers Sync now, closed and open, through the extension,
 * which renews the sign-in in the member's browser.
 */

const { open, refresh, showToast } = vi.hoisted(() => ({
  open: { value: false },
  refresh: vi.fn(),
  showToast: vi.fn(),
}));
vi.mock('../actions', () => ({ disconnectConnection: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast }));

const openCard = vi.fn();
/** The accordion the card needs: bodies always shown, the card closed */
vi.mock('./AppsAccordion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./AppsAccordion')>()),
  AppBody: ({ children }: Readonly<{ children: ReactNode }>) => (
    <div>{children}</div>
  ),
  AppToggle: () => (
    <button id="disney-toggle" type="button">
      Open Disney+
    </button>
  ),
  useAppOpen: () => ({ open: open.value, show: openCard }),
}));

const SYNCED_AT = 1_763_100_000_000;

const SYNCED: ConnectionStatus = {
  connected: true,
  lastSyncedAt: SYNCED_AT,
  latest: null,
  profileName: 'Robin',
  recent: [],
  resumeFrom: null,
  status: 'ok',
  sync: {
    error: null,
    films: 0,
    finishedAt: SYNCED_AT,
    notThisShow: 0,
    requestedAt: SYNCED_AT - 60_000,
    skipped: 0,
    stalled: false,
    state: 'ok',
    unresolved: 0,
    unresolvedOverflow: 0,
    written: 3,
  },
  total: null,
  unresolvedCount: 0,
  week: [],
};

const NEVER_SYNCED: ConnectionStatus = {
  ...SYNCED,
  lastSyncedAt: null,
  sync: null,
};

const fetchMock = vi.fn();
const sendMessage = vi.fn();

type Reply = (answer: unknown) => void;

/**
 * The extension: 0.5.4 syncs Disney+ by hand, 0.5.3 lists it only. `sync`
 * answers the hand-over; `state` the card's request-state
 */
const withExtension = ({
  state = () => ({ phase: 'sending', state: 'waiting' }),
  sync = { ok: false, reason: 'syncing' },
  version = '0.5.4',
}: Readonly<{
  state?: () => unknown;
  sync?: unknown;
  version?: string;
}> = {}) => {
  sendMessage.mockImplementation(
    (_id: string, message: { type: string }, reply: Reply) => {
      if (message.type === 'ping') {
        reply({
          installed: true,
          services: ['netflix', 'disney'],
          ...(version === '0.5.4' && { syncs: ['disney'] }),
          version,
        });
      } else if (message.type === 'sync') {
        reply(sync);
      } else if (message.type === 'request-state') {
        reply(state());
      }
    },
  );
  vi.stubGlobal('chrome', { runtime: { sendMessage } });
};

/** The API: codes, then the card's status (`status()`) */
const serve = (status: () => ConnectionStatus = () => SYNCED) => {
  fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      return Response.json(
        { code: '4829', expiresAt: Date.now() + 60_000 },
        { status: 201 },
      );
    }
    return Response.json(status());
  });
};

const show = async (
  status: ConnectionStatus,
  browser: BrowserSupport = 'supported',
) => {
  render(
    <ServicePanel browser={browser} service="disney" status={status} syncNow />,
  );
  await act(async () => {});
};

/** The pill whose words read "Manual sync only" (a phone shows "Manual") */
const manualPill = () =>
  screen.getByText(
    (_, element) =>
      element?.textContent === 'Manual sync only' &&
      element.parentElement?.textContent !== 'Manual sync only',
  );

const syncButtons = () => screen.queryAllByRole('button', { name: 'Sync now' });

const press = async (button: HTMLElement | undefined) => {
  await act(async () => {
    if (button) {
      fireEvent.click(button);
    }
  });
};

const handedOver = () =>
  sendMessage.mock.calls
    .map(([, message]) => message)
    .filter((message) => message.type === 'sync');

beforeEach(() => {
  // Midday, before the page's one clock reading (useLoadedNow) is taken: near
  // midnight the retry time read "Again Dec 7 at 00:08", the next day's wording
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.UTC(2026, 11, 4, 12));
  open.value = false;
  fetchMock.mockReset();
  refresh.mockReset();
  sendMessage.mockReset();
  showToast.mockReset();
  openCard.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  withExtension();
  serve();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a manual-sync card', () => {
  it('says “Manual sync only” beside its state pill', async () => {
    await show(SYNCED);
    expect(screen.getByText('Connected')).toBeTruthy();
    expect(manualPill()).toBeTruthy();
  });

  it('says so before it is connected too', async () => {
    await show({ ...NEVER_SYNCED, connected: false, status: null });
    expect(manualPill()).toBeTruthy();
  });

  it('says when it last synced, never that it syncs each night', async () => {
    await show(SYNCED);
    expect(screen.getByText(/^Robin · last synced/)).toBeTruthy();
    expect(screen.queryByText(/Syncing ·/)).toBeNull();
  });

  it('says it never synced before the first sync', async () => {
    await show(NEVER_SYNCED);
    expect(screen.getByText('Never synced · Robin')).toBeTruthy();
  });

  it('offers Sync now on the closed card and in the open one', async () => {
    await show(SYNCED);
    expect(syncButtons()).toHaveLength(2);
  });

  it('hides the closed card’s Sync now while the card is open', async () => {
    open.value = true;
    await show(SYNCED);
    // Hidden, its room kept: the open card's own Sync now is the one
    expect(syncButtons()).toHaveLength(1);
  });

  // A token that ran out mid-run is no fault: the next Sync now carries on
  it('says Press Sync now, not Sync stopped, when the token ran out mid-run', async () => {
    const sync = SYNCED.sync && {
      ...SYNCED.sync,
      error: 'expired' as const,
      state: 'failed' as const,
    };
    await show({ ...SYNCED, sync });
    expect(screen.queryByText('Sync stopped')).toBeNull();
    expect(
      screen.getAllByText(/Press Sync now to sync again/).length,
    ).toBeGreaterThan(0);
  });
});

describe('Sync now through the extension', () => {
  it('mints a code that runs the sync and hands it over as a sync, from the closed card', async () => {
    await show(SYNCED);
    await press(syncButtons()[0]);
    const [mint] = fetchMock.mock.calls;
    expect(mint?.[0]).toBe('/api/connections/link-code');
    expect(JSON.parse(String(mint?.[1]?.body))).toEqual({
      service: 'disney',
      sync: { since: null },
    });
    expect(handedOver()).toEqual([
      { code: '4829', service: 'disney', type: 'sync' },
    ]);
    expect(openCard).not.toHaveBeenCalled();
  });

  it('shows no code while the extension syncs without asking, only Sync now busy', async () => {
    await show(SYNCED);
    await press(syncButtons()[0]);
    expect(screen.queryByText('4829')).toBeNull();
    expect(screen.queryByText(/Confirm in the extension/)).toBeNull();
    for (const button of syncButtons()) {
      expect(button.getAttribute('aria-busy')).toBe('true');
    }
  });

  it('refreshes the card once the new run shows, so it shows the sync', async () => {
    let status = SYNCED;
    serve(() => status);
    let state: unknown = { phase: 'sending', state: 'waiting' };
    withExtension({ state: () => state });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await show(SYNCED);
    await press(syncButtons()[0]);
    // Linked and queued: the extension let go, the API shows the new run
    status = {
      ...SYNCED,
      sync: SYNCED.sync && {
        ...SYNCED.sync,
        finishedAt: null,
        requestedAt: SYNCED_AT + 5_000,
        state: 'queued',
      },
    };
    state = { phase: 'linked', state: 'gone' };
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });
    expect(refresh).toHaveBeenCalled();
  });

  it('shows the code to compare when the extension asks for Continue', async () => {
    withExtension({
      state: () => ({ phase: 'open', state: 'waiting' }),
      sync: { ok: false, reason: 'pending-consent' },
    });
    await show(SYNCED);
    await press(syncButtons()[0]);
    expect(
      screen.getAllByText(/Confirm in the extension/).length,
    ).toBeGreaterThan(0);
  });

  it('shows the code and why, in the popup’s words, when the sync failed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    withExtension({
      state: () => ({
        phase: 'failed',
        reason: 'signed-out',
        state: 'waiting',
      }),
    });
    await show(SYNCED);
    await press(syncButtons()[0]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });
    expect(
      screen.getByText(
        'This browser isn’t signed in to Disney+. Sign in on disneyplus.com, then try again.',
      ),
    ).toBeTruthy();
  });

  // How far back is the open card's: the closed card opens on it
  it('opens the card for the first sync rather than syncing from the closed one', async () => {
    await show(NEVER_SYNCED);
    await press(syncButtons()[0]);
    expect(openCard).toHaveBeenCalled();
    expect(handedOver()).toEqual([]);
  });

  it('syncs the first sync from the open card, from the day chosen', async () => {
    await show(NEVER_SYNCED);
    await press(syncButtons()[1]);
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.sync.since).toEqual(expect.any(Number));
  });

  // 0.5.3 lists Disney+, but would hand over what the server can't use
  it('asks for an update first with an extension that can’t sync Disney+', async () => {
    withExtension({ version: '0.5.3' });
    await show(SYNCED);
    expect(
      screen.getByText(
        'This version of the extension can’t sync Disney+ yet. Update it first.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Update the extension' }),
    ).toBeTruthy();
    // The closed card's Sync now opens the card on that
    await press(syncButtons()[0]);
    expect(openCard).toHaveBeenCalled();
    expect(handedOver()).toEqual([]);
  });

  it('asks for the extension first where it is missing', async () => {
    sendMessage.mockImplementation(() => undefined);
    vi.stubGlobal('chrome', undefined);
    await show(SYNCED);
    expect(
      screen.getByText('Add the extension to Chrome first, then sync here.'),
    ).toBeTruthy();
  });

  it('says to sync from Chrome on a computer where the extension can’t run', async () => {
    await show(SYNCED, 'unsupported');
    expect(screen.getByText('Sync it from Chrome on a computer.')).toBeTruthy();
    // Nothing to press on the closed card either
    expect(
      syncButtons().filter((button) => !button.hasAttribute('disabled')),
    ).toHaveLength(0);
  });

  // One every ten minutes: the API refuses sooner, and the card says when
  it('waits ten minutes after a sync, saying when it can go again', async () => {
    const lastSyncedAt = Date.now() - 60_000;
    await show({ ...SYNCED, lastSyncedAt });
    const [header, body] = syncButtons();
    expect(body?.getAttribute('aria-disabled')).toBe('true');
    // Under the button it explains, and named as its description
    const why = document.getElementById(
      body?.getAttribute('aria-describedby') ?? '',
    );
    expect(why?.textContent).toMatch(/^Again (today )?at \d\d:\d\d$/);
    expect(screen.queryByText(/^Sync again /)).toBeNull();
    // The closed card's opens the card on why
    await press(header);
    expect(openCard).toHaveBeenCalled();
    await press(body);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('says when it can sync again should the API refuse it as too soon', async () => {
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? Response.json({ retryAt: Date.now() + 300_000 }, { status: 429 })
        : Response.json(SYNCED),
    );
    await show(SYNCED);
    await press(syncButtons()[0]);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: expect.stringMatching(
          /^Disney\+ synced a moment ago\. Sync again at \d\d:\d\d\.$/,
        ),
      }),
    );
    expect(handedOver()).toEqual([]);
  });

  it('says a sync is already running should the API refuse it as one runs, and shows that run', async () => {
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? Response.json({ error: 'A sync is already running' }, { status: 409 })
        : Response.json(SYNCED),
    );
    await show(SYNCED);
    await press(syncButtons()[0]);
    expect(showToast).toHaveBeenCalledWith({
      title: 'A sync is already running.',
    });
    expect(refresh).toHaveBeenCalled();
    expect(handedOver()).toEqual([]);
  });

  // Connect again leads; the server's own Sync now has no session to read
  it('offers no Sync now while Disney+ has signed the link out', async () => {
    await show({ ...SYNCED, status: 'signed-out' });
    expect(syncButtons()).toHaveLength(0);
  });
});
