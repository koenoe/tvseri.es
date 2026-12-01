// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ConnectionStatus } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrowserSupport } from '@/lib/extension/browserSupport';
import {
  EXTENSION_STORE_URL,
  linkFailureText,
} from '@/lib/extension/extension';
import { NETFLIX } from '../../_lib/services/netflix';
import ServicePanel from './ServicePanel';

const { disconnectConnection, refresh, row, showToast } = vi.hoisted(() => ({
  disconnectConnection: vi.fn(),
  refresh: vi.fn(),
  /** The row's accordion state: open unless a test shuts it */
  row: { open: true, reveal: vi.fn() },
  showToast: vi.fn(),
}));
vi.mock('../actions', () => ({ disconnectConnection }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast }));

/** The accordion the row needs: bodies always shown (open), toggles inert. */
vi.mock('./AppsAccordion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./AppsAccordion')>()),
  AppBody: ({ children }: Readonly<{ children: ReactNode }>) => (
    <div>{children}</div>
  ),
  AppToggle: () => (
    <button id="netflix-toggle" type="button">
      Hide Netflix
    </button>
  ),
  useAppRow: () => ({ open: row.open, reveal: row.reveal }),
}));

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
  profileName: 'Koen',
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
/** The server's call on this browser */
let browser: BrowserSupport = 'supported';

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
 * `request-state` with `state()` (undefined: an older build that doesn't
 * know the question)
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
        reply(answer === undefined ? undefined : { state: answer });
      }
    },
  );
  vi.stubGlobal('chrome', { runtime: { sendMessage } });
};

const stateAsks = () =>
  sendMessage.mock.calls.filter(
    ([, message]) => message.type === 'request-state',
  ).length;

/** Renders, then lets the browser check (the extension's ping) settle */
const show = async (ui: ReactNode) => {
  const view = render(ui);
  await act(async () => {});
  return view;
};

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

const connect = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Connect Netflix' }));
  });
};

const statusPolls = () =>
  fetchMock.mock.calls.filter(([url]) => url === '/api/connections/netflix')
    .length;

/** The open row's tint layer (Netflix's colours) */
const tint = (container: HTMLElement) =>
  container.querySelector('[class*="--card-brand"]') as HTMLElement;

beforeEach(() => {
  row.open = true;
  row.reveal.mockReset();
  fetchMock.mockReset();
  refresh.mockReset();
  sendMessage.mockReset();
  showToast.mockReset();
  browser = 'supported';
  vi.stubGlobal('fetch', fetchMock);
  withExtension();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ServicePanel', () => {
  it('paints the server’s status without a fetch of its own', async () => {
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    expect(screen.getByText('Not connected')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('starts the pairing in the card on Connect', async () => {
    serve();
    const { container } = await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();

    expect(fetchMock).toHaveBeenCalledWith('/api/connections/link-code', {
      body: JSON.stringify({ service: 'netflix' }),
      method: 'POST',
    });
    expect(screen.getByText('Your code: 4 8 2 9')).toBeTruthy();
    expect(screen.getByText('Waiting for the extension')).toBeTruthy();
    expect(screen.getByText(/^Valid for/)).toBeTruthy();
    // Pairing is not live: no red panel
    expect(tint(container).className).toContain('opacity-0');
  });

  it('says so when no code comes back', async () => {
    fetchMock.mockResolvedValue(Response.json({ code: 'nope' }));
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
    expect(
      screen.getByRole('button', { name: 'Connect Netflix' }),
    ).toBeTruthy();
  });

  it('waits for the first sync on a fresh link, neutral like Plex', async () => {
    const { container } = await show(
      <ServicePanel browser={browser} service="netflix" status={CONNECTED} />,
    );
    expect(screen.getByText('Waiting for the first sync · Koen')).toBeTruthy();
    expect(tint(container).className).toContain('opacity-0');
    expect(screen.getByText('Dark')).toBeTruthy();
    expect(
      screen.getByText('Koen · 2,542 episodes in its history'),
    ).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('No sync has run yet.');
  });

  it('names the profile and its history for Netflix and Prime Video', async () => {
    for (const [service, title] of [
      ['netflix', 'Netflix profile'],
      ['prime', 'Prime Video profile'],
    ] as const) {
      const { unmount } = await show(
        <ServicePanel browser={browser} service={service} status={CONNECTED} />,
      );
      expect(screen.getByText(title)).toBeTruthy();
      unmount();
    }
  });

  // iPlayer's reader stores no profile (its child profiles are deliberately
  // not handled), so the card shows no row
  it('shows no profile row for BBC iPlayer', async () => {
    await show(
      <ServicePanel
        browser={browser}
        service="bbc"
        status={{ ...CONNECTED, profileName: null }}
      />,
    );
    expect(screen.queryByText('BBC iPlayer profile')).toBeNull();
    expect(screen.queryByText(/episodes in its history/)).toBeNull();
    expect(screen.getByText('Dark')).toBeTruthy();
  });

  it('turns live once a sync has run', async () => {
    const synced = { ...CONNECTED, lastSyncedAt: 1_763_100_000_000 };
    const { container } = await show(
      <ServicePanel browser={browser} service="netflix" status={synced} />,
    );
    expect(screen.getByText(/^Syncing · Koen · last sync/)).toBeTruthy();
    // open and live: the row takes Netflix's colour
    expect(tint(container).className).toContain('opacity-100');
  });

  it('disconnects behind a confirm, then shows the refreshed status', async () => {
    disconnectConnection.mockResolvedValue({ data: undefined, ok: true });
    const { rerender } = await show(
      <ServicePanel browser={browser} service="netflix" status={CONNECTED} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Disconnect Netflix' }),
      );
    });
    expect(disconnectConnection).toHaveBeenCalledTimes(1);

    // The action's refresh() hands the card the new status
    await act(async () => {
      rerender(
        <ServicePanel
          browser={browser}
          service="netflix"
          status={NOT_CONNECTED}
        />,
      );
    });
    expect(screen.getByText('Not connected')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Connect Netflix' }),
    ).toBeTruthy();
  });

  it('flips to connected when the poll sees the link land', async () => {
    vi.useFakeTimers();
    let linked = false;
    serve(() => (linked ? CONNECTED : NOT_CONNECTED));
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    expect(screen.getByText('Your code: 4 8 2 9')).toBeTruthy();

    linked = true;
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.getByText('Waiting for the first sync · Koen')).toBeTruthy();
    // the server's status takes over
    expect(refresh).toHaveBeenCalled();
    // said once, and focus left with the code's Cancel goes to the card's toggle
    expect(showToast).toHaveBeenLastCalledWith({ title: 'Netflix connected' });
    expect(document.activeElement?.id).toBe('netflix-toggle');
  });

  it('keeps focus on the card: on Cancel once the code is up, then on the toggle after Cancel', async () => {
    serve();
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Cancel' }),
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    });
    expect(document.activeElement?.id).toBe('netflix-toggle');
  });

  // Connect's press moves focus to Cancel once the code is up: Enter held
  // on Connect mustn't walk on and revoke the code just minted
  it('lets a held Enter on Connect not press Cancel', async () => {
    serve();
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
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
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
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
      answers[0]?.({ ok: true, profile: 'Koen' });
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
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.getByText('Waiting for the extension')).toBeTruthy();
  });

  it('stops polling once the code has expired, after one last check', async () => {
    vi.useFakeTimers();
    serve(undefined, 10_000);
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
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
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    await act(async () => {
      vi.advanceTimersByTime(11_000);
    });
    linked = true;
    await act(async () => {
      vi.advanceTimersByTime(15_000);
    });
    expect(screen.getByText('Waiting for the first sync · Koen')).toBeTruthy();
  });

  it('says a code expired, as a status message (WCAG 4.1.3)', async () => {
    vi.useFakeTimers();
    serve(undefined, 10_000);
    withExtension({ ok: false, reason: 'signed-out' });
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    await act(async () => {
      vi.advanceTimersByTime(11_000);
    });
    // Over the reason the dead code couldn't link: a new code is the way on
    const spoken = screen.getByText('Code expired. Get a new code.');
    expect(spoken.getAttribute('aria-live')).toBe('polite');
    expect(
      screen.queryByText(linkFailureText(NETFLIX)['signed-out']),
    ).toBeNull();
  });

  it('revokes the code on Cancel and goes back to Connect', async () => {
    serve();
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/connections/link-code', {
      body: JSON.stringify({ code: '4829' }),
      method: 'DELETE',
    });
    expect(
      screen.getByRole('button', { name: 'Connect Netflix' }),
    ).toBeTruthy();
  });

  // The viewer holds one code: a mint on one card revokes the other's, so
  // that card stops polling a dead code and goes back to Connect
  it('ends another card’s pairing when this card mints a code', async () => {
    serve();
    withExtension({ ok: false, reason: 'pending-consent' });
    await show(
      <>
        <ServicePanel
          browser={browser}
          service="netflix"
          status={NOT_CONNECTED}
        />
        <ServicePanel browser={browser} service="bbc" status={NOT_CONNECTED} />
      </>,
    );
    await connect();
    expect(screen.getByText('Your code: 4 8 2 9')).toBeTruthy();
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Connect BBC iPlayer' }),
      );
    });
    expect(screen.getByText('Your code: 4 8 3 0')).toBeTruthy();
    expect(screen.queryByText('Your code: 4 8 2 9')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Connect Netflix' }),
    ).toBeTruthy();
    // and says what took its place
    expect(
      screen.getByText(
        'BBC iPlayer’s request took its place in the extension. Press Connect to try again.',
      ),
    ).toBeTruthy();
    // The server already revoked it: nothing to cancel
    expect(
      fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE'),
    ).toEqual([]);
  });

  it('copies the code and confirms with a toast, or says it couldn’t', async () => {
    serve();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    });
    expect(writeText).toHaveBeenCalledWith('4829');
    expect(showToast).toHaveBeenLastCalledWith({ title: 'Copied your code' });

    // for a moment the button says so itself
    writeText.mockRejectedValue(new Error('denied'));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copied' }));
    });
    expect(showToast).toHaveBeenLastCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
  });
});

describe('the pairing’s poll', () => {
  const pair = async (state: () => unknown) => {
    vi.useFakeTimers();
    withConsent(state);
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    expect(screen.getByText('Continue in the extension')).toBeTruthy();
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
    expect(screen.getByText('Waiting for the first sync · Koen')).toBeTruthy();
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
    expect(screen.getByText('Waiting for the first sync · Koen')).toBeTruthy();
  });

  it('reads the server every 3 seconds when the extension can’t say (an older build)', async () => {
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
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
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
      await show(
        <ServicePanel
          browser={browser}
          service="netflix"
          status={NOT_CONNECTED}
        />,
      );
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

describe('ServicePanel and the extension', () => {
  it('draws ghosts, not “Not connected”, until the extension answers', () => {
    render(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    expect(screen.queryByText('Not connected')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Connect Netflix' }),
    ).toBeNull();
  });

  it('is unavailable from the first paint where the extension can’t run', () => {
    browser = 'unsupported';
    // No act(): the server's call needs no browser check
    render(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    expect(sendMessage).not.toHaveBeenCalled();
    expect(screen.getByText('Not available in this browser')).toBeTruthy();
    expect(
      screen.getByText(
        'Netflix connects through the tvseri.es extension for Chrome on a computer.',
      ),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Connect Netflix' }),
    ).toBeNull();
  });

  it('asks again when the tab shows, so an extension installed meanwhile is found', async () => {
    vi.stubGlobal('chrome', undefined);
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    expect(screen.getByRole('link', { name: /^Add to Chrome/ })).toBeTruthy();

    withExtension();
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.queryByRole('link', { name: /^Add to Chrome/ })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Connect Netflix' }),
    ).toBeTruthy();
  });

  it('drops the extension’s answer for a code that was cancelled', async () => {
    serve();
    const answers: Array<Reply> = [];
    withExtension((reply: Reply) => {
      answers.push(reply);
    });
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    });
    // A new code is on screen when the old one's answer comes back
    await connect();
    expect(screen.getByText('Your code: 4 8 3 0')).toBeTruthy();
    await act(async () => {
      answers[0]?.({ ok: false, reason: 'signed-out' });
    });
    expect(
      screen.queryByText(linkFailureText(NETFLIX)['signed-out']),
    ).toBeNull();
  });

  it('leads with Add to Chrome while the extension is missing, Connect disabled with the reason', async () => {
    vi.stubGlobal('chrome', undefined);
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    const add = screen.getByRole('link', { name: /^Add to Chrome/ });
    expect(add.getAttribute('href')).toBe(EXTENSION_STORE_URL);
    const connectButton = screen.getByRole('button', {
      name: 'Connect Netflix',
    }) as HTMLButtonElement;
    expect(connectButton.disabled).toBe(true);
    expect(
      screen.getByText('Add the extension to Chrome first, then connect here.'),
    ).toBeTruthy();
  });

  it('asks for an update when the installed extension can’t connect this service', async () => {
    sendMessage.mockImplementation(
      (_id: string, message: { type: string }, reply: Reply) => {
        if (message.type === 'ping') {
          reply({ installed: true, services: ['bbc'], version: '0.1.0' });
        }
      },
    );
    vi.stubGlobal('chrome', { runtime: { sendMessage } });
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    expect(
      screen.getByRole('link', { name: 'Update the extension' }),
    ).toBeTruthy();
    expect(
      (
        screen.getByRole('button', {
          name: 'Connect Netflix',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it('opens How it works over the page until the service is connected', async () => {
    vi.stubGlobal('chrome', undefined);
    const { rerender } = await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    const how = screen.getByRole('button', {
      name: /^How it works\s*\(the extension\)$/,
    });
    fireEvent.click(how);
    expect(window.location.hash).toBe('#how-it-works');
    window.history.replaceState(null, '', window.location.pathname);

    rerender(
      <ServicePanel browser={browser} service="netflix" status={CONNECTED} />,
    );
    expect(
      screen.queryByRole('button', {
        name: /^How it works\s*\(the extension\)$/,
      }),
    ).toBeNull();
  });

  it('hands the code to the extension, and keeps it on screen', async () => {
    serve();
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    expect(sendMessage).toHaveBeenCalledWith(
      'gnejijlljabmdidklojkipaflnpameok',
      { code: '4829', service: 'netflix', type: 'link' },
      expect.any(Function),
    );
    expect(screen.getByText('Your code: 4 8 2 9')).toBeTruthy();
  });

  it('asks to confirm in the extension once it has the code, and keeps polling', async () => {
    vi.useFakeTimers();
    let linked = false;
    serve(() => (linked ? CONNECTED : NOT_CONNECTED));
    withExtension({ ok: false, reason: 'pending-consent' });
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    expect(screen.getByText('Continue in the extension')).toBeTruthy();
    // the code stays, to compare with the popup's; the steps have gone
    expect(screen.getByText('Your code: 4 8 2 9')).toBeTruthy();
    expect(screen.queryByText(NETFLIX.copy.steps[0] ?? '')).toBeNull();
    expect(
      screen.getByText(
        'Continue in the extension. In its popup, top right of Chrome. Code 4829.',
      ),
    ).toBeTruthy();

    // Confirmed in the popup: the poll sees the link land
    linked = true;
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.getByText('Waiting for the first sync · Koen')).toBeTruthy();
  });

  // The popup closed (a click away) before the viewer decided: the same
  // code goes to the extension again, which opens its popup again
  it('opens the extension again with the same code, only while confirming', async () => {
    vi.useFakeTimers();
    serve(undefined, 5000);
    withExtension({ ok: false, reason: 'pending-consent' });
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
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
    expect(screen.getByText('Continue in the extension')).toBeTruthy();

    // Expired while it had focus: focus stays on the button in its place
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

  it('offers no Open the extension before the extension has the code', async () => {
    serve();
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    expect(
      screen.queryByRole('button', { name: 'Open the extension' }),
    ).toBeNull();
  });

  it('hears when the viewer cancels in the extension: back to Connect, the code revoked, and says so', async () => {
    vi.useFakeTimers();
    serve(() => NOT_CONNECTED);
    sendMessage.mockImplementation(
      (_id: string, message: { type: string }, reply: Reply) => {
        if (message.type === 'ping') {
          reply({ installed: true, services: ['netflix'], version: '0.3.0' });
        } else if (message.type === 'link') {
          reply({ ok: false, reason: 'pending-consent' });
        } else if (message.type === 'request-state') {
          reply({ state: 'declined' });
        }
      },
    );
    vi.stubGlobal('chrome', { runtime: { sendMessage } });
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    expect(screen.getByText('Continue in the extension')).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.queryByText('Continue in the extension')).toBeNull();
    // Nothing left to cancel by hand: the code goes, Connect comes back
    expect(screen.queryByText('Waiting for the extension')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Connect Netflix' }),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/connections/link-code', {
      body: JSON.stringify({ code: '4829' }),
      method: 'DELETE',
    });
    // said once, above Connect
    expect(screen.getByText('Cancelled in the extension.')).toBeTruthy();
  });

  it('tells the extension when the card’s Cancel drops the code', async () => {
    serve();
    withExtension({ ok: false, reason: 'pending-consent' });
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    });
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
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    expect(screen.getByText('Continue in the extension')).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.queryByText('Continue in the extension')).toBeNull();
    expect(screen.getByRole('button', { name: 'Get a new code' })).toBeTruthy();
  });

  it('says why the extension couldn’t link, in the popup’s words', async () => {
    serve();
    withExtension({ ok: false, reason: 'signed-out' });
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    expect(
      screen.getByText(linkFailureText(NETFLIX)['signed-out']),
    ).toBeTruthy();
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
      const { unmount } = await show(
        <ServicePanel
          browser={browser}
          service="netflix"
          status={NOT_CONNECTED}
        />,
      );
      await connect();
      expect(screen.getByText(words)).toBeTruthy();
      unmount();
    }
  });

  it('checks at once when the extension says it linked', async () => {
    serve(() => CONNECTED);
    withExtension({ ok: true, profile: 'Koen' });
    await show(
      <ServicePanel
        browser={browser}
        service="netflix"
        status={NOT_CONNECTED}
      />,
    );
    await connect();
    expect(screen.getByText('Waiting for the first sync · Koen')).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
  });

  it('asks to reconnect once Netflix signs the session out', async () => {
    await show(
      <ServicePanel browser={browser} service="netflix" status={SIGNED_OUT} />,
    );
    expect(screen.getByText('Netflix signed you out · reconnect')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Connect again' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeTruthy();
  });

  it('offers Connect again on the shut row, which opens it and goes straight to the code', async () => {
    serve(() => SIGNED_OUT);
    row.open = false;
    await show(
      <ServicePanel browser={browser} service="netflix" status={SIGNED_OUT} />,
    );
    const step = screen.getByRole('button', { name: 'Connect again: Netflix' });
    await act(async () => {
      fireEvent.click(step);
    });
    // opened without pointing anywhere: the code takes the body
    expect(row.reveal).toHaveBeenCalledWith(step, false);
    expect(screen.getByText('Your code: 4 8 2 9')).toBeTruthy();
  });

  it('points at Add to Chrome instead when the extension is missing', async () => {
    sendMessage.mockImplementation(() => undefined);
    vi.stubGlobal('chrome', undefined);
    row.open = false;
    await show(
      <ServicePanel browser={browser} service="netflix" status={SIGNED_OUT} />,
    );
    const step = screen.getByRole('button', { name: 'Connect again: Netflix' });
    fireEvent.click(step);
    expect(row.reveal).toHaveBeenCalledWith(step, true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('leaves the next step to the body once the row is open', async () => {
    await show(
      <ServicePanel browser={browser} service="netflix" status={SIGNED_OUT} />,
    );
    expect(
      screen.queryByRole('button', { name: 'Connect again: Netflix' }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'Connect again' })).toBeTruthy();
  });

  it('shows a later sign-out once the server has caught up with a relink', async () => {
    vi.useFakeTimers();
    let linked = false;
    serve(() => (linked ? CONNECTED : SIGNED_OUT));
    const { rerender } = await show(
      <ServicePanel browser={browser} service="netflix" status={SIGNED_OUT} />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Connect again' }));
    });
    linked = true;
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.getByText('Waiting for the first sync · Koen')).toBeTruthy();

    // The refresh lands the link, then a later one says Netflix signed it out
    await act(async () => {
      rerender(
        <ServicePanel browser={browser} service="netflix" status={CONNECTED} />,
      );
    });
    await act(async () => {
      rerender(
        <ServicePanel
          browser={browser}
          service="netflix"
          status={SIGNED_OUT}
        />,
      );
    });
    expect(screen.getByText('Netflix signed you out · reconnect')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Connect again' })).toBeTruthy();
  });

  it('keeps pairing while the poll still sees the signed-out link', async () => {
    vi.useFakeTimers();
    serve(() => SIGNED_OUT);
    await show(
      <ServicePanel browser={browser} service="netflix" status={SIGNED_OUT} />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Connect again' }));
    });
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.getByText('Waiting for the extension')).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });
});

/**
 * The handoff from a newer extension (0.5.3): what it does with the code,
 * said back as it happens, so neither side needs a manual cancel
 */
describe('the row and the extension, one flow', () => {
  /** The extension's `request-state` answer, whole (`{ state, reason }`) */
  let said: unknown = { phase: 'waiting', state: 'waiting' };

  const handOver = async (status = NOT_CONNECTED) => {
    vi.useFakeTimers();
    sendMessage.mockImplementation(
      (_id: string, message: { type: string }, reply: Reply) => {
        if (message.type === 'ping') {
          reply({ installed: true, services: ['netflix'], version: '0.5.3' });
        } else if (message.type === 'link') {
          reply({ ok: false, reason: 'pending-consent' });
        } else if (message.type === 'request-state') {
          reply(said);
        } else if (message.type === 'cancel') {
          reply({ ok: true });
        }
      },
    );
    vi.stubGlobal('chrome', { runtime: { sendMessage } });
    await show(
      <ServicePanel browser={browser} service="netflix" status={status} />,
    );
    await connect();
  };

  /** The extension answers once more */
  const nextAnswer = async (answer: unknown) => {
    said = answer;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
  };

  const links = () =>
    sendMessage.mock.calls
      .filter(([, message]) => message.type === 'link')
      .map(([, message]) => message.code);

  const deletes = () =>
    fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE');

  it('says its popup is open, then offers to open it again once it closed', async () => {
    serve();
    await handOver();
    await nextAnswer({ phase: 'open', state: 'waiting' });
    expect(
      screen.getByText('Its popup is open, top right of Chrome. Code 4829.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Open it again' })).toBeNull();

    await nextAnswer({ phase: 'waiting', state: 'waiting' });
    expect(
      screen.getByText('The extension closed before you pressed Continue'),
    ).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Open it again' }));
    });
    // the same code, not a new one
    expect(links()).toEqual(['4829', '4829']);
  });

  it('holds Cancel while the session is on its way', async () => {
    serve();
    await handOver();
    await nextAnswer({ phase: 'sending', state: 'gone' });
    expect(screen.getByText('Linking Netflix…')).toBeTruthy();
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(cancel.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(cancel);
    expect(screen.getByText('Your code: 4 8 2 9')).toBeTruthy();
    expect(deletes()).toEqual([]);
  });

  it('says why it failed, and tries again with the same code when the read failed', async () => {
    serve();
    await handOver();
    await nextAnswer({
      phase: 'failed',
      reason: 'signed-out',
      state: 'waiting',
    });
    expect(
      screen.getByText('Netflix says this browser isn’t signed in'),
    ).toBeTruthy();
    expect(screen.getByText('Your code: 4 8 2 9')).toBeTruthy();
    // the failure closed the popup: the way back to it
    expect(
      screen.getByRole('button', { name: 'Open the extension' }),
    ).toBeTruthy();

    await nextAnswer({
      phase: 'failed',
      reason: 'test-read-failed',
      state: 'gone',
    });
    expect(screen.getByText('Netflix didn’t answer the check')).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    });
    expect(links()).toEqual(['4829', '4829']);
  });

  it('offers a new code once the API refused this one', async () => {
    serve();
    await handOver();
    await nextAnswer({ phase: 'failed', reason: 'bad-code', state: 'gone' });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Get a new code' }));
    });
    expect(links()).toEqual(['4829', '4830']);
  });

  it('goes back to Connect by itself when a newer request took its place, revoking nothing', async () => {
    serve();
    await handOver();
    await nextAnswer({ phase: 'replaced', state: 'gone' });
    expect(
      screen.getByRole('button', { name: 'Connect Netflix' }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Another request took its place in the extension. Press Connect to try again.',
      ),
    ).toBeTruthy();
    // a DELETE would revoke the newer code
    expect(deletes()).toEqual([]);
  });

  it('lands the link at once when the extension says it linked', async () => {
    let linked = false;
    serve(() => (linked ? CONNECTED : NOT_CONNECTED));
    await handOver();
    linked = true;
    await nextAnswer({ phase: 'linked', state: 'gone' });
    expect(statusPolls()).toBe(1);
    expect(screen.getByText('Waiting for the first sync · Koen')).toBeTruthy();
  });

  it('tells the extension when the code runs out, so its popup drops it', async () => {
    serve(undefined, 5000);
    await handOver();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(screen.getByRole('button', { name: 'Get a new code' })).toBeTruthy();
    // marked expired: the popup says why rather than just closing
    expect(sendMessage).toHaveBeenCalledWith(
      'gnejijlljabmdidklojkipaflnpameok',
      { code: '4829', expired: true, type: 'cancel' },
      expect.any(Function),
    );
  });
});
