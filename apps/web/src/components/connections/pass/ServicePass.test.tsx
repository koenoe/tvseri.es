// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ConnectionService, ConnectionStatus } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { webCardOf } from '@/lib/connections/passCard';
import { PASS_WORDS } from '@/lib/connections/passWords';
import { serviceCardPlan } from '@/lib/connections/serviceCard';
import { NETFLIX } from '@/lib/connections/services/netflix';
import type { BrowserSupport } from '@/lib/extension/browserSupport';
import { linkFailureText } from '@/lib/extension/extension';
import { atAddress, phoneWallet } from '@/test/phoneWallet';
import { appToggleId } from '../appToggleId';
import { RailPairingProvider, RailPairingSlot } from '../rail/RailPairing';
import ServicePass from './ServicePass';
import Wallet from './Wallet';

/**
 * A service on Connected apps: a row until it is linked, a pass from then
 * on. Connect hands a code to the extension, whose card shows in the rail
 * (`PassPairing`); the server's status is what lands the link.
 */

const { disconnectConnection, refresh, showToast } = vi.hoisted(() => ({
  disconnectConnection: vi.fn(),
  refresh: vi.fn(),
  showToast: vi.fn(),
}));
vi.mock('@/lib/connections/actions', () => ({ disconnectConnection }));
vi.mock('next/navigation', async () => ({
  ...(await import('@/test/phoneWallet')).navigation(),
  useRouter: () => ({ refresh }),
}));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast }));

const CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

const NOT_CONNECTED: ConnectionStatus = {
  connected: false,
  lastSyncedAt: null,
  latest: null,
  profileName: null,
  recent: [],
  resumeFrom: null,
  status: null,
  sync: null,
  total: null,
  unresolvedCount: 0,
  week: [],
};

const CONNECTED: ConnectionStatus = {
  connected: true,
  lastSyncedAt: null,
  latest: {
    episodeTitle: 'Alpha and Omega',
    title: 'Dark',
    watchedAt: 1_763_000_000_000,
  },
  profileName: 'Robin',
  recent: [],
  resumeFrom: null,
  status: 'ok',
  sync: null,
  total: 2542,
  unresolvedCount: 0,
  week: [],
};

const SIGNED_OUT: ConnectionStatus = {
  ...CONNECTED,
  lastSyncedAt: 1_763_100_000_000,
  status: 'signed-out',
};

const fetchMock = vi.fn();
const sendMessage = vi.fn();

type Reply = (answer: unknown) => void;

/**
 * The extension in this browser: answers a ping, and a link with
 * `linkReply` (undefined: never; a function: it answers when it likes)
 */
const withExtension = (linkReply?: unknown) => {
  sendMessage.mockImplementation(
    (_id: string, message: { type: string }, reply: Reply) => {
      if (message.type === 'ping') {
        reply({
          installed: true,
          services: ['netflix', 'bbc'],
          version: '0.3.0',
        });
      } else if (typeof linkReply === 'function') {
        linkReply(reply);
      } else if (linkReply !== undefined) {
        reply(linkReply);
      }
    },
  );
  vi.stubGlobal('chrome', { runtime: { sendMessage } });
};

/**
 * An extension that asks the viewer to confirm, and answers the card's
 * `request-state` with `state()` (undefined: no answer)
 */
const withConsent = (state: () => unknown) => {
  sendMessage.mockImplementation(
    (_id: string, message: { type: string }, reply: Reply) => {
      if (message.type === 'ping') {
        reply({ installed: true, services: ['netflix'], version: '0.3.0' });
      } else if (message.type === 'link') {
        reply({ ok: false, reason: 'pending-consent' });
      } else if (message.type === 'request-state') {
        const answer = state();
        reply(
          answer === undefined ? undefined : { phase: answer, state: answer },
        );
      }
    },
  );
  vi.stubGlobal('chrome', { runtime: { sendMessage } });
};

const stateAsks = () =>
  sendMessage.mock.calls.filter(
    ([, message]) => message.type === 'request-state',
  ).length;

/**
 * The API behind the card: codes that live `ttl` ms (4829 first, then
 * 4830…), and the link once `linked()`
 */
const serve = (linked: () => unknown = () => NOT_CONNECTED, ttl = 60_000) => {
  let next = 4829;
  fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      const code = String(next);
      next += 1;
      return Response.json(
        { code, expiresAt: Date.now() + ttl },
        { status: 201 },
      );
    }
    if (init?.method === 'DELETE') {
      return new Response(null, { status: 204 });
    }
    return Response.json(linked());
  });
};

/** One service as `ServiceCard` hands it over: its card and its scalars */
const pass = (
  service: ConnectionService,
  status: ConnectionStatus,
  browser: BrowserSupport = 'supported',
) => {
  const plan = serviceCardPlan(service, status, undefined, {
    userAgent: CHROME,
  });
  return (
    <ServicePass
      browser={browser}
      card={webCardOf(service, status, undefined, null)}
      key={service}
      status={status.connected ? plan.status : null}
    />
  );
};

/**
 * Connected apps: the rail's slot for the pairing card, the linked
 * services in the wallet (Netflix's page open), the rest as rows
 */
const page = (
  statuses: Readonly<Partial<Record<ConnectionService, ConnectionStatus>>>,
  browser: BrowserSupport = 'supported',
): ReactNode => {
  const entries = Object.entries(statuses) as Array<
    [ConnectionService, ConnectionStatus]
  >;
  const linked = entries.filter(([, status]) => status.connected);
  const rows = entries.filter(([, status]) => !status.connected);
  const ids = linked.map(([id]) => id);
  atAddress(ids[0] ?? null);
  return (
    <RailPairingProvider>
      <aside data-testid="rail">
        <RailPairingSlot />
      </aside>
      {ids.length > 0 ? (
        <Wallet ids={ids} opened={ids[0] ?? null}>
          {linked.map(([id, status]) => pass(id, status, browser))}
        </Wallet>
      ) : null}
      {rows.map(([id, status]) => pass(id, status, browser))}
    </RailPairingProvider>
  );
};

/** Renders, then lets the browser check (the extension's ping) settle */
const show = async (
  statuses: Readonly<Partial<Record<ConnectionService, ConnectionStatus>>>,
  browser: BrowserSupport = 'supported',
) => {
  const view = render(page(statuses, browser));
  await act(async () => {});
  return {
    ...view,
    redraw: async (
      next: Readonly<Partial<Record<ConnectionService, ConnectionStatus>>>,
    ) => {
      await act(async () => {
        view.rerender(page(next, browser));
      });
    },
  };
};

/** The row of a service not linked yet: Connect where this browser can */
const row = (name = 'Netflix') =>
  screen.getByRole('button', { name: new RegExp(`^${name}`) });

const connect = async (name = 'Netflix') => {
  await act(async () => {
    fireEvent.click(row(name));
  });
};

const press = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

/** The pass's own way to open, where focus goes back to */
const head = (name = 'Netflix') => screen.getByRole('link', { name });

const rail = () => screen.getByTestId('rail');

const statusPolls = () =>
  fetchMock.mock.calls.filter(([url]) => url === '/api/connections/netflix')
    .length;

const ISSUING = 'Connecting Netflix…';
const CONFIRM_SPOKEN = 'Confirm in the extension, top right of Chrome';

beforeEach(() => {
  fetchMock.mockReset();
  refresh.mockReset();
  sendMessage.mockReset();
  showToast.mockReset();
  disconnectConnection.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  withExtension();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

phoneWallet();

describe('a service not linked yet', () => {
  it('paints the server’s status without a fetch of its own', async () => {
    await show({ netflix: NOT_CONNECTED });
    expect(row().textContent).toContain(PASS_WORDS.notConnected);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('starts the pairing on Connect, its card in the rail', async () => {
    serve();
    await show({ netflix: NOT_CONNECTED });
    await connect();
    expect(fetchMock).toHaveBeenCalledWith('/api/connections/link-code', {
      body: JSON.stringify({ service: 'netflix' }),
      method: 'POST',
    });
    const card = screen.getByRole('region', { name: 'Connect Netflix' });
    expect(rail().contains(card)).toBe(true);
    expect(card.textContent).toContain('Confirm in the extension');
    expect(screen.getByText('Code 4 8 2 9')).toBeTruthy();
    // The row says it waits; nothing on it to press again
    expect(screen.getByText(PASS_WORDS.waiting)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Netflix/ })).toBeNull();
  });

  it('says so when no code comes back', async () => {
    fetchMock.mockResolvedValue(Response.json({ code: 'nope' }));
    await show({ netflix: NOT_CONNECTED });
    await connect();
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
    expect(row().textContent).toContain(PASS_WORDS.notConnected);
  });

  it('turns into a pass, connecting, when the poll sees the link land, its head then holding focus', async () => {
    vi.useFakeTimers();
    let linked = false;
    serve(() => (linked ? CONNECTED : NOT_CONNECTED));
    const { redraw } = await show({ netflix: NOT_CONNECTED });
    await connect();
    linked = true;
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.getByText(ISSUING)).toBeTruthy();
    expect(
      screen.queryByRole('region', { name: 'Connect Netflix' }),
    ).toBeNull();
    expect(refresh).toHaveBeenCalled();
    // Said once
    expect(showToast).toHaveBeenLastCalledWith({ title: 'Netflix connected' });
    // Focus left with the code's Cancel: the refresh draws the pass in the
    // wallet, and its head takes it
    await redraw({ netflix: CONNECTED });
    expect(document.activeElement).toBe(head());
  });

  it('keeps focus with the pairing: on Cancel once the code is up, then back on the row after Cancel', async () => {
    serve();
    await show({ netflix: NOT_CONNECTED });
    await connect();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Cancel' }),
    );
    await press('Cancel');
    expect(document.activeElement).toBe(row());
  });

  // Connect's press moves focus to Cancel once the code is up: Enter held
  // on Connect mustn't walk on and revoke the code just minted
  it('lets a held Enter on Connect not press Cancel', async () => {
    serve();
    await show({ netflix: NOT_CONNECTED });
    await connect();
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(document.activeElement).toBe(cancel);
    // fireEvent returns false once the default was prevented
    expect(fireEvent.keyDown(cancel, { key: 'Enter', repeat: true })).toBe(
      false,
    );
  });

  it('lands a link once when the poll and the extension’s answer overlap', async () => {
    vi.useFakeTimers();
    const answers: Array<Reply> = [];
    withExtension((reply: Reply) => {
      answers.push(reply);
    });
    serve();
    await show({ netflix: NOT_CONNECTED });
    await connect();
    // Both reads are in flight when the link lands
    const reads: Array<() => void> = [];
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          reads.push(() => resolve(Response.json(CONNECTED)));
        }),
    );
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    await act(async () => {
      answers[0]?.({ ok: true, profile: 'Robin' });
    });
    expect(reads).toHaveLength(2);
    await act(async () => {
      for (const read of reads) {
        read();
      }
    });
    const landed = showToast.mock.calls.filter(
      ([toast]) => toast.title === 'Netflix connected',
    );
    expect(landed).toHaveLength(1);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('ignores a poll answer that isn’t a status', async () => {
    vi.useFakeTimers();
    serve(() => ({ connected: true }));
    await show({ netflix: NOT_CONNECTED });
    await connect();
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.getByText(PASS_WORDS.waiting)).toBeTruthy();
    expect(screen.queryByText(ISSUING)).toBeNull();
  });

  it('stops polling once the code has expired, after one last check', async () => {
    vi.useFakeTimers();
    serve(undefined, 10_000);
    await show({ netflix: NOT_CONNECTED });
    await connect();

    await act(async () => {
      vi.advanceTimersByTime(11_000);
    });
    expect(screen.getByText('Expired')).toBeTruthy();
    const polls = statusPolls();
    expect(polls).toBeGreaterThan(0);

    // 15s past expiry: one more, then none
    await act(async () => {
      vi.advanceTimersByTime(13_000);
    });
    expect(statusPolls()).toBe(polls);
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(statusPolls()).toBe(polls + 1);
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(statusPolls()).toBe(polls + 1);
    expect(screen.getByRole('button', { name: 'Get a new code' })).toBeTruthy();
  });

  // A Continue pressed as the code ran out: its link is saved just after
  it('lands a link that shows up just after the code expired', async () => {
    vi.useFakeTimers();
    let linked = false;
    serve(() => (linked ? CONNECTED : NOT_CONNECTED), 10_000);
    await show({ netflix: NOT_CONNECTED });
    await connect();
    await act(async () => {
      vi.advanceTimersByTime(11_000);
    });
    linked = true;
    await act(async () => {
      vi.advanceTimersByTime(15_000);
    });
    expect(screen.getByText(ISSUING)).toBeTruthy();
  });

  // The rail's card swaps for the expired one: the words are said by a
  // region that was there before them, so they are announced
  it('says a code expired, as a status message (WCAG 4.1.3)', async () => {
    vi.useFakeTimers();
    serve(undefined, 10_000);
    await show({ netflix: NOT_CONNECTED });
    const region = screen
      .getAllByText((_, node) => node?.getAttribute('aria-live') === 'polite')
      .find((node) => node.textContent === '');
    expect(region).toBeTruthy();
    await connect();
    expect(region?.textContent).toBe(CONFIRM_SPOKEN);
    withExtension({ ok: false, reason: 'signed-out' });
    await act(async () => {
      vi.advanceTimersByTime(11_000);
    });
    expect(region?.isConnected).toBe(true);
    // Over the reason the dead code couldn't link: a new code is the way on
    expect(region?.textContent).toBe('Code expired. Get a new code.');
    expect(
      screen.queryByText(linkFailureText(NETFLIX)['signed-out']),
    ).toBeNull();
  });

  it('revokes the code on Cancel and goes back to Connect', async () => {
    serve();
    await show({ netflix: NOT_CONNECTED });
    await connect();
    await press('Cancel');
    expect(fetchMock).toHaveBeenCalledWith('/api/connections/link-code', {
      body: JSON.stringify({ code: '4829' }),
      method: 'DELETE',
    });
    expect(row().textContent).toContain(PASS_WORDS.notConnected);
    expect(
      screen.queryByRole('region', { name: 'Connect Netflix' }),
    ).toBeNull();
  });

  // The viewer holds one code: a mint on one card revokes the other's, so
  // that card stops polling a dead code and goes back to Connect
  it('ends another service’s pairing when this one mints a code', async () => {
    serve();
    withExtension({ ok: false, reason: 'pending-consent' });
    await show({ bbc: NOT_CONNECTED, netflix: NOT_CONNECTED });
    await connect();
    expect(screen.getByText('Code 4 8 2 9')).toBeTruthy();
    await connect('BBC iPlayer');
    expect(screen.getByText('Code 4 8 3 0')).toBeTruthy();
    expect(screen.queryByText('Code 4 8 2 9')).toBeNull();
    expect(row().textContent).toContain(PASS_WORDS.notConnected);
    // The server already revoked it: nothing to cancel
    expect(
      fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE'),
    ).toEqual([]);
  });

  it('copies the code it shows with a refusal, and confirms with a toast, or says it couldn’t', async () => {
    serve();
    withExtension({ ok: false, reason: 'signed-out' });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    await show({ netflix: NOT_CONNECTED });
    await connect();

    await press('Copy');
    expect(writeText).toHaveBeenCalledWith('4829');
    expect(showToast).toHaveBeenLastCalledWith({ title: 'Copied your code' });

    // for a moment the button says so itself
    writeText.mockRejectedValue(new Error('denied'));
    await press('Copied');
    expect(showToast).toHaveBeenLastCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
  });
});

describe('the pairing’s poll', () => {
  const pair = async (state: () => unknown) => {
    vi.useFakeTimers();
    withConsent(state);
    await show({ netflix: NOT_CONNECTED });
    await connect();
    expect(screen.getByText('Confirm in the extension')).toBeTruthy();
  };

  // The extension drops its request only once the link is saved: while it
  // still waits, the server can't have the link
  it('asks the extension each second, not the server, while it waits', async () => {
    let linked = false;
    serve(() => (linked ? CONNECTED : NOT_CONNECTED));
    let state = 'waiting';
    await pair(() => state);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_100);
    });
    expect(stateAsks()).toBe(10);
    expect(statusPolls()).toBe(0);

    // Linked: the extension let go, and the server is read at once
    linked = true;
    state = 'gone';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(statusPolls()).toBe(1);
    expect(screen.getByText(ISSUING)).toBeTruthy();
  });

  // A code typed into another browser's extension links without this one
  // ever letting go: the server still hears it, only slower
  it('still reads the server every 15 seconds while the extension waits', async () => {
    let linked = false;
    serve(() => (linked ? CONNECTED : NOT_CONNECTED));
    await pair(() => 'waiting');
    // 15 s from the extension's first "waiting", a second in
    await act(async () => {
      await vi.advanceTimersByTimeAsync(16_100);
    });
    expect(statusPolls()).toBe(1);
    linked = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(statusPolls()).toBe(2);
    expect(screen.getByText(ISSUING)).toBeTruthy();
  });

  it('reads the server every 3 seconds when the extension gives no answer', async () => {
    serve();
    await pair(() => undefined);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9100);
    });
    expect(statusPolls()).toBe(3);
  });

  it('reads the server every 3 seconds without the extension’s handover', async () => {
    vi.useFakeTimers();
    serve();
    await show({ netflix: NOT_CONNECTED });
    await connect();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9100);
    });
    expect(statusPolls()).toBe(3);
    expect(stateAsks()).toBe(0);
  });

  it('checks at once when the tab shows again', async () => {
    vi.useFakeTimers();
    let hidden = false;
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => hidden,
    });
    try {
      serve();
      await show({ netflix: NOT_CONNECTED });
      await connect();
      hidden = true;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });
      expect(statusPolls()).toBe(0);
      hidden = false;
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      expect(statusPolls()).toBe(1);
    } finally {
      Reflect.deleteProperty(document, 'hidden');
    }
  });
});

describe('a row and the extension', () => {
  it('offers nothing to press until the extension answers', () => {
    render(page({ netflix: NOT_CONNECTED }));
    expect(screen.queryByRole('button', { name: /^Netflix/ })).toBeNull();
  });

  it('offers nothing to press from the first paint where the extension can’t run', () => {
    // No act(): the server's call needs no browser check
    render(page({ netflix: NOT_CONNECTED }, 'unsupported'));
    expect(sendMessage).not.toHaveBeenCalled();
    expect(screen.getByText(PASS_WORDS.notConnected)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Netflix/ })).toBeNull();
  });

  it('asks again when the tab shows, so an extension installed meanwhile is found', async () => {
    vi.stubGlobal('chrome', undefined);
    await show({ netflix: NOT_CONNECTED });
    expect(screen.queryByRole('button', { name: /^Netflix/ })).toBeNull();

    withExtension();
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(row()).toBeTruthy();
  });

  it('drops the extension’s answer for a code that was cancelled', async () => {
    serve();
    const answers: Array<Reply> = [];
    withExtension((reply: Reply) => {
      answers.push(reply);
    });
    await show({ netflix: NOT_CONNECTED });
    await connect();
    await press('Cancel');
    // A new code is on screen when the old one's answer comes back
    await connect();
    expect(screen.getByText('Code 4 8 3 0')).toBeTruthy();
    await act(async () => {
      answers[0]?.({ ok: false, reason: 'signed-out' });
    });
    expect(
      screen.queryByText(linkFailureText(NETFLIX)['signed-out']),
    ).toBeNull();
  });

  it('says the extension needs its update where its version can’t connect this service', async () => {
    sendMessage.mockImplementation(
      (_id: string, message: { type: string }, reply: Reply) => {
        if (message.type === 'ping') {
          reply({ installed: true, services: ['bbc'], version: '0.1.0' });
        }
      },
    );
    vi.stubGlobal('chrome', { runtime: { sendMessage } });
    await show({ netflix: NOT_CONNECTED });
    expect(screen.getByText(PASS_WORDS.needsUpdate)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Netflix/ })).toBeNull();
  });

  it('hands the code to the extension, and keeps it on screen', async () => {
    serve();
    await show({ netflix: NOT_CONNECTED });
    await connect();
    expect(sendMessage).toHaveBeenCalledWith(
      'gnejijlljabmdidklojkipaflnpameok',
      { code: '4829', service: 'netflix', type: 'link' },
      expect.any(Function),
    );
    expect(screen.getByText('Code 4 8 2 9')).toBeTruthy();
  });

  it('asks to confirm in the extension, says so once, and keeps polling', async () => {
    vi.useFakeTimers();
    let linked = false;
    serve(() => (linked ? CONNECTED : NOT_CONNECTED));
    withExtension({ ok: false, reason: 'pending-consent' });
    await show({ netflix: NOT_CONNECTED });
    await connect();
    expect(screen.getByText('Confirm in the extension')).toBeTruthy();
    expect(screen.getByText('Code 4 8 2 9')).toBeTruthy();
    expect(screen.getByText(CONFIRM_SPOKEN).getAttribute('aria-live')).toBe(
      'polite',
    );

    linked = true;
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.getByText(ISSUING)).toBeTruthy();
  });

  // The popup closed (a click away) before the viewer decided: the same
  // code goes to the extension again, which opens its popup again
  it('opens the extension again with the same code; expired, focus moves on to Get a new code', async () => {
    vi.useFakeTimers();
    serve(undefined, 5000);
    withExtension({ ok: false, reason: 'pending-consent' });
    await show({ netflix: NOT_CONNECTED });
    await connect();
    const open = screen.getByRole('button', { name: 'Open the extension' });
    await act(async () => {
      fireEvent.click(open);
    });
    const links = sendMessage.mock.calls.filter(
      ([, message]) => message.type === 'link',
    );
    expect(links.map(([, message]) => message)).toEqual([
      { code: '4829', service: 'netflix', type: 'link' },
      { code: '4829', service: 'netflix', type: 'link' },
    ]);

    // Expired while it had focus: the card it was on leaves, and focus
    // goes to the way on in the one that takes its place
    open.focus();
    await act(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(
      screen.queryByRole('button', { name: 'Open the extension' }),
    ).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Get a new code' }),
    );
  });

  // Focus elsewhere on the page is the viewer's: the swap mustn't take it
  it('leaves focus where it is when a code expires away from it', async () => {
    vi.useFakeTimers();
    serve(undefined, 5000);
    await show({ netflix: NOT_CONNECTED });
    await connect();
    const elsewhere = document.createElement('button');
    document.body.append(elsewhere);
    elsewhere.focus();
    await act(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByRole('button', { name: 'Get a new code' })).toBeTruthy();
    expect(document.activeElement).toBe(elsewhere);
    elsewhere.remove();
  });

  it('hears when the viewer cancels in the extension: back to Connect, the code revoked, and says so', async () => {
    vi.useFakeTimers();
    serve(() => NOT_CONNECTED);
    withConsent(() => 'declined');
    await show({ netflix: NOT_CONNECTED });
    await connect();
    expect(screen.getByText('Confirm in the extension')).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    // Nothing left to cancel by hand: the code goes, Connect comes back
    expect(screen.queryByText('Confirm in the extension')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(row().textContent).toContain(PASS_WORDS.notConnected);
    expect(fetchMock).toHaveBeenCalledWith('/api/connections/link-code', {
      body: JSON.stringify({ code: '4829' }),
      method: 'DELETE',
    });
    expect(showToast).toHaveBeenCalledWith({
      title: 'Cancelled in the extension',
    });
  });

  it('tells the extension when the card’s Cancel drops the code', async () => {
    serve();
    withExtension({ ok: false, reason: 'pending-consent' });
    await show({ netflix: NOT_CONNECTED });
    await connect();
    await press('Cancel');
    expect(sendMessage).toHaveBeenCalledWith(
      'gnejijlljabmdidklojkipaflnpameok',
      { code: '4829', type: 'cancel' },
      expect.any(Function),
    );
  });

  it('offers a new code once a code waiting in the extension expires', async () => {
    vi.useFakeTimers();
    serve(undefined, 5000);
    withExtension({ ok: false, reason: 'pending-consent' });
    await show({ netflix: NOT_CONNECTED });
    await connect();
    expect(screen.getByText('Confirm in the extension')).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.queryByText('Confirm in the extension')).toBeNull();
    expect(screen.getByRole('button', { name: 'Get a new code' })).toBeTruthy();
  });

  it('says why the extension couldn’t link, in the popup’s words, with the code', async () => {
    serve();
    withExtension({ ok: false, reason: 'signed-out' });
    await show({ netflix: NOT_CONNECTED });
    await connect();
    expect(
      screen.getAllByText(linkFailureText(NETFLIX)['signed-out']).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('Your code: 4 8 2 9')).toBeTruthy();
  });

  // The extension's own reasons: the service's site gave it no session
  it('says why the extension found no session, in the popup’s words', async () => {
    for (const [reason, words] of [
      ['no-profile', 'Pick a profile on Netflix, then try again.'],
      [
        'site-not-loaded',
        'Netflix didn’t load. Open netflix.com in this browser, then try again.',
      ],
    ] as const) {
      serve();
      withExtension({ ok: false, reason });
      const { unmount } = await show({ netflix: NOT_CONNECTED });
      await connect();
      expect(screen.getAllByText(words).length).toBeGreaterThan(0);
      unmount();
    }
  });

  it('checks at once when the extension says it linked', async () => {
    serve(() => CONNECTED);
    withExtension({ ok: true, profile: 'Robin' });
    await show({ netflix: NOT_CONNECTED });
    await connect();
    expect(screen.getByText(ISSUING)).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
  });
});

describe('a linked pass', () => {
  it('waits for the first sync on a fresh link, its page naming the profile', async () => {
    await show({ netflix: CONNECTED });
    expect(screen.queryByText('Connected')).toBeNull();
    expect(
      screen.getByText('Robin · 2,542 episodes in its history'),
    ).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('No sync has run yet.');
  });

  it('names the profile and its history for Netflix and Prime Video', async () => {
    for (const [service, title] of [
      ['netflix', 'Netflix profile'],
      ['prime', 'Prime Video profile'],
    ] as const) {
      const { unmount } = await show({ [service]: CONNECTED });
      expect(screen.getByText(title)).toBeTruthy();
      unmount();
    }
  });

  // iPlayer's reader stores no profile (its child profiles are deliberately
  // not handled), so the page shows no row
  it('shows no profile row for BBC iPlayer', async () => {
    await show({ bbc: { ...CONNECTED, profileName: null } });
    expect(screen.queryByText('BBC iPlayer profile')).toBeNull();
    expect(screen.queryByText(/episodes in its history/)).toBeNull();
  });

  it('turns live once a sync has run: the last sync on its head, the profile on its page', async () => {
    await show({ netflix: { ...CONNECTED, lastSyncedAt: 1_763_100_000_000 } });
    const article = head().closest('article');
    expect(article?.textContent).toMatch(/Last sync /);
    expect(article?.textContent).not.toContain('Robin');
    expect(screen.getByText(/^Robin · /)).toBeTruthy();
  });

  it('carries the toggle’s id on its head, where focus goes when its content leaves', async () => {
    await show({ netflix: CONNECTED });
    expect(head().id).toBe(appToggleId('netflix'));
    expect(head().getAttribute('aria-expanded')).toBe('true');
    // A link, so a new tab opens it there
    expect(head().getAttribute('href')).toBe(
      '/settings/connected-apps?app=netflix',
    );
  });

  // Focus is on its head once it opens: Tab goes on into its page
  it('comes before its own page in the order Tab takes', async () => {
    await show({ netflix: CONNECTED });
    const page = document.querySelector('[data-pass-page="netflix"]');
    expect(page).not.toBeNull();
    expect(
      head().compareDocumentPosition(page as Node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('disconnects behind a confirm, then shows the refreshed status', async () => {
    disconnectConnection.mockResolvedValue({
      data: { removedAt: null },
      ok: true,
    });
    const { redraw } = await show({ netflix: CONNECTED });
    fireEvent.click(screen.getByRole('button', { name: /^Disconnect/ }));
    await press('Disconnect Netflix');
    expect(disconnectConnection).toHaveBeenCalledTimes(1);

    // Its head holds focus as the page leaves
    expect(document.activeElement).toBe(head());

    // The action's refresh() hands the page the new status: the row's
    // button takes focus once the extension has answered
    await redraw({ netflix: NOT_CONNECTED });
    expect(row().textContent).toContain(PASS_WORDS.notConnected);
    expect(document.activeElement).toBe(row());
  });

  it('hands focus to its row after a Disconnect where nothing can connect it', async () => {
    disconnectConnection.mockResolvedValue({
      data: { removedAt: null },
      ok: true,
    });
    const { redraw, unmount } = await show(
      { netflix: CONNECTED },
      'unsupported',
    );
    fireEvent.click(screen.getByRole('button', { name: /^Disconnect/ }));
    await press('Disconnect Netflix');
    await redraw({ netflix: NOT_CONNECTED });
    expect(screen.queryByRole('button', { name: /^Netflix/ })).toBeNull();
    expect(document.activeElement?.id).toBe(appToggleId('netflix'));
    // Once: back on the page later, it takes nothing
    unmount();
    await act(async () => {});
    await show({ netflix: NOT_CONNECTED }, 'unsupported');
    expect(document.activeElement).toBe(document.body);
  });

  it('asks to reconnect once Netflix signs the session out', async () => {
    await show({ netflix: SIGNED_OUT });
    expect(screen.getByText(NETFLIX.copy.reconnect)).toBeTruthy();
    // The status line says it: no pill beside Connect again
    expect(screen.queryByText('Needs you')).toBeNull();
    expect(screen.getByRole('button', { name: 'Connect again' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Disconnect/ })).toBeTruthy();
  });

  // What's under the button moved down 56px as the extension answered
  it('holds the button’s room, unpressable, until the extension answers', async () => {
    sendMessage.mockImplementation(() => undefined);
    render(page({ netflix: SIGNED_OUT }));
    expect(screen.queryByRole('button', { name: 'Connect again' })).toBeNull();
    const [held] = screen.getAllByText('Connect again');
    expect(held?.closest('[inert]')).toBeTruthy();
  });

  it('hands focus back to its head after Cancel on Connect again', async () => {
    serve(() => SIGNED_OUT);
    await show({ netflix: SIGNED_OUT });
    await press('Connect again');
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Cancel' }),
    );
    await press('Cancel');
    expect(document.activeElement).toBe(head());
  });

  it('shows a later sign-out once the server has caught up with a relink, focus on its head', async () => {
    vi.useFakeTimers();
    let linked = false;
    serve(() => (linked ? CONNECTED : SIGNED_OUT));
    const { redraw } = await show({ netflix: SIGNED_OUT });
    await press('Connect again');
    linked = true;
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.getByText(ISSUING)).toBeTruthy();
    expect(showToast).toHaveBeenLastCalledWith({ title: 'Netflix connected' });
    // Focus left with the code's Cancel: the pass's head holds it
    expect(document.activeElement?.id).toBe(appToggleId('netflix'));

    await redraw({ netflix: CONNECTED });
    await redraw({ netflix: SIGNED_OUT });
    expect(screen.getByText(NETFLIX.copy.reconnect)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Connect again' })).toBeTruthy();
  });

  it('keeps pairing while the poll still sees the signed-out link', async () => {
    vi.useFakeTimers();
    serve(() => SIGNED_OUT);
    await show({ netflix: SIGNED_OUT });
    await press('Connect again');
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.getByText(PASS_WORDS.waiting)).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });
});
