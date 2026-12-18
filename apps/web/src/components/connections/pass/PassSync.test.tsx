// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import type { ConnectionService, ConnectionStatus } from '@tvseri.es/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { webCardOf } from '@/lib/connections/passCard';
import { serviceCardPlan } from '@/lib/connections/serviceCard';
import { sinceChoices } from '@/lib/connections/syncScope';
import { atAddress, phoneWallet } from '@/test/phoneWallet';
import ServicePass from './ServicePass';
import Wallet from './Wallet';

/**
 * A linked pass's sync: How far back and Sync now before the first sync,
 * the run under way on its face, Sync now on its page, and the page's one
 * status poll while a run moves (`useSyncRefresh`).
 */

const { refresh, router, showToast, syncConnection } = vi.hoisted(() => {
  const refresh = vi.fn();
  return {
    refresh,
    // One object over every render, as Next's is: the poll's effect reads it
    router: { refresh },
    showToast: vi.fn(),
    syncConnection: vi.fn(),
  };
});
vi.mock('@/lib/connections/actions', () => ({
  disconnectConnection: vi.fn(),
  syncConnection,
}));
vi.mock('next/navigation', async () => ({
  ...(await import('@/test/phoneWallet')).navigation(),
  useRouter: () => router,
}));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast }));

type Sync = NonNullable<ConnectionStatus['sync']>;

const CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

const RUNNING: Sync = {
  error: null,
  films: 0,
  finishedAt: null,
  notThisShow: 0,
  requestedAt: 1_763_099_000_000,
  skipped: 0,
  stalled: false,
  state: 'running',
  unresolved: 0,
  unresolvedOverflow: 0,
  written: 0,
};
const DONE: Sync = {
  ...RUNNING,
  finishedAt: 1_763_100_000_000,
  state: 'ok',
  written: 3,
};
const STATUS: ConnectionStatus = {
  connected: true,
  lastSyncedAt: null,
  latest: null,
  profileName: 'Robin',
  recent: [],
  resumeFrom: null,
  status: 'ok',
  sync: null,
  total: null,
  unresolvedCount: 0,
  week: [],
};

/** Each pass in the wallet, the first one's page open */
const page = (
  statuses: Readonly<Partial<Record<ConnectionService, ConnectionStatus>>>,
  role?: string,
) => {
  const entries = Object.entries(statuses) as Array<
    [ConnectionService, ConnectionStatus]
  >;
  const ids = entries.map(([id]) => id);
  atAddress(ids[0] ?? null);
  return (
    <Wallet ids={ids} opened={ids[0] ?? null}>
      {entries.map(([id, status]) => (
        <ServicePass
          browser="supported"
          card={webCardOf(id, status, role, null)}
          key={id}
          status={
            serviceCardPlan(id, status, role, { userAgent: CHROME }).status
          }
        />
      ))}
    </Wallet>
  );
};

const show = async (
  statuses: Readonly<Partial<Record<ConnectionService, ConnectionStatus>>>,
  role?: string,
) => {
  const view = render(page(statuses, role));
  await act(async () => {});
  return {
    redraw: async (
      next: Readonly<Partial<Record<ConnectionService, ConnectionStatus>>>,
    ) => {
      await act(async () => {
        view.rerender(page(next, role));
      });
    },
  };
};

const netflix = (overrides: Partial<ConnectionStatus>) => ({
  netflix: { ...STATUS, ...overrides },
});

const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

const answering = (
  syncs: Readonly<Partial<Record<string, Sync>>>,
  fetchMock = vi.fn(),
) => {
  fetchMock.mockImplementation(async (url: string) => {
    const service = url.split('/').at(-1) ?? '';
    return Response.json({ ...STATUS, sync: syncs[service] ?? null });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const spoken = () => screen.getByRole('status').textContent;

/** The pass's own (How far back's) before the first sync, else the page's */
const syncNow = () => {
  const [first] = screen.getAllByRole('button', { name: 'Sync now' });
  if (!first) {
    throw new Error('No Sync now');
  }
  return first;
};

beforeEach(() => {
  refresh.mockReset();
  showToast.mockReset();
  syncConnection.mockReset();
  // The extension isn't asked for a linked service that syncs on its own
  vi.stubGlobal('chrome', undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

phoneWallet();

describe('a pass’s sync, said', () => {
  it('says the last sync’s counts in a status region', async () => {
    await show(netflix({ lastSyncedAt: 1, sync: DONE }));
    expect(spoken()).toBe('3 new episodes');
  });

  it('counts the review list as it stands, not as the run left it', async () => {
    await show(
      netflix({
        lastSyncedAt: 1,
        sync: { ...DONE, unresolved: 3 },
        unresolvedCount: 1,
      }),
    );
    expect(spoken()).toBe('3 new episodes · 1 to review');
  });

  it('keeps a running sync’s counts out of the status region', async () => {
    await show(netflix({ sync: { ...RUNNING, written: 5 } }));
    expect(spoken()).toBe('Syncing your Netflix history now…');
  });

  it('doesn’t repeat the sign-out the pass already says', async () => {
    const signedOut: Sync = {
      ...DONE,
      error: 'signed-out',
      state: 'failed',
      written: 0,
    };
    await show(
      netflix({ lastSyncedAt: 1, status: 'signed-out', sync: signedOut }),
    );
    expect(spoken()).toBe('');
    expect(screen.queryByText(/Sync stopped|signed out of Netflix/)).toBeNull();
  });
});

/** The page's Sync group */
const syncGroup = () => {
  const group = screen
    .getByRole('heading', { name: 'Sync' })
    .closest('section');
  if (!group) {
    throw new Error('No Sync group');
  }
  return group;
};

// passes-spec §4.1, §5: a finished run's counts, in the server's words
describe('the page’s Sync group', () => {
  it('shows a finished run’s counts under the last sync', async () => {
    await show(
      netflix({
        lastSyncedAt: 1,
        sync: { ...DONE, skipped: 1203, written: 12 },
      }),
    );
    expect(syncGroup().textContent).toContain(
      '12 new episodes · 1,203 already watched',
    );
  });

  it('says a run that brought nothing new as such', async () => {
    await show(netflix({ lastSyncedAt: 1, sync: { ...DONE, written: 0 } }));
    expect(syncGroup().textContent).toContain('No new episodes');
  });

  // §1.3, item 3: the day the first sync read from stays on the live page
  it('says how far back the first sync read, once it ended', async () => {
    const since = new Date(2026, 7, 15).getTime();
    await show(netflix({ lastSyncedAt: 1, sync: { ...DONE, since } }));
    expect(syncGroup().textContent).toContain('From August 15, 2026 to today.');
    // Only a first sync takes a day (the API's `scopeOf`): no picker to open
    expect(screen.queryByRole('group', { name: 'How far back' })).toBeNull();
  });

  it('has no How far back once a later run replaced the first', async () => {
    await show(netflix({ lastSyncedAt: 1, sync: DONE }));
    expect(within(syncGroup()).queryByText(/^From /)).toBeNull();
  });

  it('counts a run only once it ended', async () => {
    await show(
      netflix({
        lastSyncedAt: 1,
        sync: { ...RUNNING, skipped: 2, written: 5 },
      }),
    );
    expect(syncGroup().textContent).not.toContain('new episodes');
  });
});

describe('Sync now', () => {
  it('offers Sync now only when the plan allows it: the first sync, or an admin', async () => {
    await show(netflix({ lastSyncedAt: 1, sync: DONE }));
    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
    cleanup();
    await show(netflix({ lastSyncedAt: 1, sync: DONE }), 'admin');
    expect(syncNow()).toBeTruthy();
    cleanup();
    await show(netflix({}));
    expect(syncNow()).toBeTruthy();
  });

  it('queues a sync on Sync now and says so when it can’t', async () => {
    syncConnection.mockResolvedValue({ error: 'failed', ok: false });
    await show(netflix({ lastSyncedAt: 1, sync: DONE }), 'admin');
    await act(async () => {
      fireEvent.click(syncNow());
    });
    expect(syncConnection).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
  });

  it('says Syncing now from the press on, and takes it back when it fails', async () => {
    let answer = (_: unknown) => {};
    syncConnection.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await show(netflix({ lastSyncedAt: 1, sync: DONE }), 'admin');
    expect(screen.queryByText('Syncing now')).toBeNull();
    await act(async () => {
      fireEvent.click(syncNow());
    });
    expect(screen.getAllByText('Syncing now').length).toBeGreaterThan(0);
    expect(syncNow().getAttribute('aria-busy')).toBe('true');
    await act(async () => answer({ error: 'failed', ok: false }));
    expect(screen.queryByText('Syncing now')).toBeNull();
    expect(syncNow().getAttribute('aria-busy')).not.toBe('true');
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
  });

  it('can’t be pressed again while a sync runs', async () => {
    await show(netflix({ lastSyncedAt: 1, sync: RUNNING }), 'admin');
    expect(syncNow().getAttribute('aria-busy')).toBe('true');
  });
});

describe('How far back', () => {
  it('asks before the first sync, and sends the day pressed', async () => {
    syncConnection.mockResolvedValue({ ok: true });
    await show(netflix({}));
    expect(screen.getByRole('group', { name: 'How far back' })).toBeTruthy();
    const days = sinceChoices(Date.now(), null);
    const [, second] = days;
    const chips = screen
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('aria-pressed'))
      .filter(
        (button) => !['Since', 'Everything'].includes(button.textContent ?? ''),
      );
    expect(chips).toHaveLength(days.length);
    // One quick day is pressed from the start
    expect(
      chips.filter((chip) => chip.getAttribute('aria-pressed') === 'true'),
    ).toHaveLength(1);
    await act(async () => {
      fireEvent.click(chips[1] as HTMLElement);
    });
    expect(chips[1]?.getAttribute('aria-pressed')).toBe('true');
    await act(async () => {
      fireEvent.click(syncNow());
    });
    const [, body] = syncConnection.mock.calls[0] ?? [];
    expect(body).toEqual({ since: second?.day });
    // The start of a day, on this clock
    expect(new Date(body.since).getHours()).toBe(0);
  });

  it('sends Everything as no day, its days out of reach', async () => {
    syncConnection.mockResolvedValue({ ok: true });
    await show(netflix({ total: 2542 }));
    fireEvent.click(screen.getByRole('button', { name: 'Everything' }));
    expect(
      screen.getByText('All 2,542 episodes in its history, in one go.'),
    ).toBeTruthy();
    // The days stay in their place, dimmed and out of reach, so nothing
    // moves under the pointer
    const chip = screen
      .getAllByRole('button')
      .find((button) => button.closest('[inert]') !== null);
    expect(chip).toBeTruthy();
    await act(async () => {
      fireEvent.click(syncNow());
    });
    expect(syncConnection).toHaveBeenCalledWith('netflix', { since: null });
  });

  it('asks only before the first sync: not once one has run or started', async () => {
    const { redraw } = await show(netflix({ lastSyncedAt: 1, sync: DONE }));
    expect(screen.queryByRole('group', { name: 'How far back' })).toBeNull();
    await redraw(netflix({ sync: { ...RUNNING, stalled: true } }));
    expect(screen.queryByRole('group', { name: 'How far back' })).toBeNull();
  });

  it('after linking again, carries on from where the last sync reached', async () => {
    const reached = new Date(2026, 10, 2, 21, 30).getTime();
    await show(netflix({ resumeFrom: reached }));
    expect(
      screen.getByText(
        'Carries on from your last sync. Pick an earlier day to read further back.',
      ),
    ).toBeTruthy();
  });
});

describe('the run’s poll', () => {
  it('asks the card’s status route every 5 seconds, refreshing the page only on a change', async () => {
    vi.useFakeTimers({ now: RUNNING.requestedAt + 1000 });
    const fetchMock = answering({ netflix: RUNNING });
    await show(netflix({ sync: RUNNING }));
    await advance(10_100);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith('/api/connections/netflix');
    expect(refresh).not.toHaveBeenCalled();

    answering({ netflix: { ...RUNNING, written: 4 } }, fetchMock);
    await advance(5_000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('refreshes once when the sync ends, then stops asking', async () => {
    vi.useFakeTimers({ now: RUNNING.requestedAt + 1000 });
    const fetchMock = answering({ netflix: DONE });
    const { redraw } = await show(netflix({ sync: RUNNING }));
    await advance(5_100);
    expect(refresh).toHaveBeenCalledTimes(1);

    await redraw(netflix({ lastSyncedAt: 1, sync: DONE }));
    await advance(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('backs off to every 30 seconds after the first minute', async () => {
    vi.useFakeTimers({ now: RUNNING.requestedAt + 1000 });
    const fetchMock = answering({ netflix: RUNNING });
    await show(netflix({ sync: RUNNING }));
    await advance(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(12);
    await advance(29_900);
    expect(fetchMock).toHaveBeenCalledTimes(12);
    await advance(200);
    expect(fetchMock).toHaveBeenCalledTimes(13);
  });

  it('shares one timer and one refresh between the page’s syncing passes', async () => {
    vi.useFakeTimers({ now: RUNNING.requestedAt + 1000 });
    const fetchMock = answering({
      bbc: { ...RUNNING, written: 2 },
      netflix: { ...RUNNING, written: 5 },
    });
    await show({
      bbc: { ...STATUS, sync: RUNNING },
      netflix: { ...STATUS, sync: RUNNING },
    });
    await advance(5_100);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith('/api/connections/netflix');
    expect(fetchMock).toHaveBeenCalledWith('/api/connections/bbc');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('keeps asking while a long sync still checks in, past 20 minutes', async () => {
    vi.useFakeTimers({ now: RUNNING.requestedAt + 45 * 60_000 });
    const fetchMock = answering({ netflix: RUNNING });
    await show(netflix({ sync: RUNNING }));
    await advance(30_100);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stops asking once the API says the sync stalled, says so, and offers Sync now again', async () => {
    vi.useFakeTimers({ now: RUNNING.requestedAt + 1000 });
    const fetchMock = answering({ netflix: RUNNING });
    const { redraw } = await show(netflix({ sync: RUNNING }));
    await advance(5_100);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await redraw(netflix({ sync: { ...RUNNING, stalled: true } }));
    await advance(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(spoken()).toBe(
      'The last sync stopped before it finished. The next one picks up where it stopped.',
    );
    expect(syncGroup().textContent).toContain('stopped before it finished');
    const button = syncNow();
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(button.getAttribute('aria-disabled')).not.toBe('true');
    expect(button.getAttribute('aria-busy')).not.toBe('true');
  });

  it('doesn’t ask while the tab is hidden, and catches up when it shows', async () => {
    vi.useFakeTimers({ now: RUNNING.requestedAt + 1000 });
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const fetchMock = answering({ netflix: { ...RUNNING, written: 1 } });
    await show(netflix({ sync: RUNNING }));
    await advance(60_000);
    expect(fetchMock).not.toHaveBeenCalled();

    hidden.mockReturnValue(false);
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await advance(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    hidden.mockRestore();
  });
});
