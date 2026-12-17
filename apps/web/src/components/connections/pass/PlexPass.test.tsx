// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import type { WebhookStatus } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { USER_DISPLAY_COOKIE_NAME } from '@/auth/cookies';
import { showToast } from '@/components/ui/toast/showToast';
import { createPlexUrl, updatePlex } from '@/lib/connections/actions';
import { plexCardAnswer } from '@/lib/connections/plexPass';
import {
  isLinkedPlexCard,
  type LinkedPlexCard,
} from '@/lib/connections/plexPassView';
import { PLEX_WORDS } from '@/lib/connections/plexWords';
import { PLEX_HINT_KEY } from '@/lib/viewer/htmlHints';
import { setCookie } from '@/test/setCookie';

import PlexPass from './PlexPass';
import PlexRow from './PlexRow';
import Wallet from './Wallet';

const ok = () => Promise.resolve({ data: undefined, ok: true as const });
vi.mock('@/lib/connections/actions', () => ({
  createPlexUrl: vi.fn(() => ok()),
  disconnectPlex: vi.fn(() => ok()),
  revealPlexUrl: vi.fn(() =>
    Promise.resolve({
      data: { url: 'https://www.tvseri.es/api/webhooks/scrobble/plex?token=t' },
      ok: true as const,
    }),
  ),
  updatePlex: vi.fn(() => ok()),
}));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  setCookie(`${USER_DISPLAY_COOKIE_NAME}=; max-age=0`);
  window.localStorage.clear();
});

const AT = 1_762_000_000_000;

const status = (
  over: Partial<Extract<WebhookStatus, { connected: true }>> = {},
): Extract<WebhookStatus, { connected: true }> => ({
  connected: true,
  createdAt: '2025-02-01T10:00:00.000Z',
  lastAccount: null,
  lastReceivedAt: null,
  onlyAccount: null,
  paused: false,
  recent: [],
  urlWorks: true,
  week: [],
  ...over,
});

/** The server's own card for that status: one rule for the app and the web */
const cardOf = (facts: Extract<WebhookStatus, { connected: true }>) => {
  const card = plexCardAnswer(facts);
  if (!isLinkedPlexCard(card)) {
    throw new Error('not linked');
  }
  return card;
};

const pass = (
  facts: Extract<WebhookStatus, { connected: true }>,
  card: LinkedPlexCard = cardOf(facts),
) => <PlexPass card={card} lastReceivedAt={facts.lastReceivedAt} />;

/** In a wallet with its page open, as a link (`?app=plex`) opens it */
const opened = (facts: Extract<WebhookStatus, { connected: true }>) => (
  <Wallet front="plex" ids={['plex']} opened="plex">
    {pass(facts)}
  </Wallet>
);

describe('PlexPass', () => {
  it('waiting: the URL and its steps on its face, no pill', () => {
    render(pass(status()));
    expect(screen.getByText('Waiting for the first scrobble')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show' })).toBeTruthy();
    expect(screen.getByText(/In Plex: Settings/)).toBeTruthy();
    expect(screen.queryByText('Connected')).toBeNull();
  });

  // How Plex connects (Plex Pass) is said once, under Media server
  it('receiving: the Connected pill, never what Plex needs', () => {
    render(pass(status({ lastReceivedAt: AT })));
    expect(screen.getByText('Connected')).toBeTruthy();
    expect(screen.queryByText('Needs Plex Pass')).toBeNull();
  });

  // passes-spec §1.7: the warning pill is dropped, its line says it
  it('a refused URL: no pill; Create a new URL makes one at once, shown', async () => {
    render(pass(status({ urlWorks: false })));
    expect(screen.queryByText('Needs you')).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create a new URL' }));
    });
    expect(createPlexUrl).toHaveBeenCalledOnce();
    expect(showToast).toHaveBeenCalledWith({
      title: 'New URL created: paste it into Plex. It works within a minute.',
    });
  });

  // Optimistic until the refreshed card lands: the save is held here
  it('pausing turns the face to the switch in the same frame', async () => {
    let saved: (result: Awaited<ReturnType<typeof ok>>) => void = () => {};
    vi.mocked(updatePlex).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          saved = resolve;
        }),
    );
    const { container } = render(opened(status({ lastReceivedAt: AT })));
    const page = container.querySelector<HTMLElement>('[data-open-pass]');
    if (!page) {
      throw new Error('no page');
    }
    await act(async () => {
      fireEvent.click(
        within(page).getByRole('switch', { name: 'Pause scrobbling' }),
      );
    });
    expect(updatePlex).toHaveBeenCalledWith({ paused: true });
    expect(screen.getByText('Paused · Plex plays aren’t marked')).toBeTruthy();
    // The switch moved onto the face: the page no longer has it
    expect(within(page).queryByRole('switch')).toBeNull();
    expect(screen.getAllByRole('switch')).toHaveLength(1);
    await act(async () => saved({ data: undefined, ok: true }));
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Scrobbling paused' }),
    );
  });

  // Both can't be undone: the old URL stops working, or the scrobbles stop
  it.each([
    ['New URL', 'Create a new URL'],
    ['Disconnect', 'Disconnect Plex'],
  ])('confirms %s as a destructive action', (trigger, confirm) => {
    render(opened(status({ lastReceivedAt: AT })));
    fireEvent.click(screen.getByRole('button', { name: trigger }));
    expect(screen.getByRole('button', { name: confirm }).dataset.tone).toBe(
      'danger',
    );
  });

  // The row gives way to its confirm, whose question is its message: once
  it('says New URL’s warning once while its confirm is open', () => {
    render(opened(status({ lastReceivedAt: AT })));
    fireEvent.click(screen.getByRole('button', { name: 'New URL' }));
    expect(screen.getAllByText(PLEX_WORDS.newUrl.message)).toHaveLength(1);
  });

  // The confirm row's buttons leave with it: focus must not fall to the
  // page. New URL's goes back to its trigger
  it('confirming New URL hands focus back to it', async () => {
    render(opened(status({ lastReceivedAt: AT })));
    fireEvent.click(screen.getByRole('button', { name: 'New URL' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create a new URL' }));
    });
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'New URL' }),
    );
  });

  // Disconnect's pass leaves with the refresh: its row under Media server
  // takes focus as it comes
  it('confirming Disconnect hands focus to Plex’s row once the pass leaves', async () => {
    const linked = status({ lastReceivedAt: AT });
    const { rerender } = render(opened(linked));
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Disconnect Plex' }));
    });
    // The refreshed page: no Plex in the wallet, its row under Media server
    rerender(
      <>
        <Wallet front="netflix" ids={['netflix']}>
          <i />
        </Wallet>
        <PlexRow name="Plex" text="Not connected" toast="" />
      </>,
    );
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /Plex/ }),
    );
  });

  // The switch moves from the open page to the face: focus goes with it
  it('pausing on the page hands focus to the switch on the face', async () => {
    vi.mocked(updatePlex).mockImplementationOnce(() => new Promise(() => {}));
    render(opened(status({ lastReceivedAt: AT })));
    await act(async () => {
      fireEvent.click(screen.getByRole('switch', { name: 'Pause scrobbling' }));
    });
    expect(document.activeElement).toBe(
      screen.getByRole('switch', { name: 'Pause scrobbling' }),
    );
  });

  // The other way: the switch leaves the face for the open page
  it('unpausing on the face hands focus to the switch on the page', async () => {
    vi.mocked(updatePlex).mockImplementationOnce(() => new Promise(() => {}));
    const { container } = render(
      opened(status({ lastReceivedAt: AT, paused: true })),
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('switch', { name: 'Pause scrobbling' }));
    });
    const page = container.querySelector<HTMLElement>('[data-open-pass]');
    expect(document.activeElement).toBe(
      page && within(page).getByRole('switch', { name: 'Pause scrobbling' }),
    );
  });

  // Its row's press issues it: the pass's head takes focus as it lands
  it('creating from the row hands focus to the pass’s head as it arrives', async () => {
    const { rerender } = render(
      <>
        <Wallet front="netflix" ids={['netflix']}>
          <i />
        </Wallet>
        <PlexRow name="Plex" text="Not connected" toast="" />
      </>,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Plex/ }));
    });
    rerender(
      <Wallet front="netflix" ids={['plex', 'netflix']}>
        {pass(status())}
        <i />
      </Wallet>,
    );
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Plex' }),
    );
  });

  it('opened while waiting: its head alone, the URL on the page', () => {
    const { container } = render(opened(status()));
    const page = container.querySelector<HTMLElement>('[data-open-pass]');
    expect(page && within(page).getByText('Your URL')).toBeTruthy();
    // The URL field is drawn once, on the page
    expect(screen.getAllByRole('button', { name: 'Show' })).toHaveLength(1);
  });

  it.each([
    ['waiting for a first scrobble', null, 'wait'],
    ['receiving', AT, 'on'],
  ] as const)(
    'leaves this browser the shape it drew (%s), for the next hard load’s placeholder',
    (_case, lastReceivedAt, shape) => {
      setCookie(`${USER_DISPLAY_COOKIE_NAME}=nina`);
      render(pass(status({ lastReceivedAt })));
      expect(
        JSON.parse(window.localStorage.getItem(PLEX_HINT_KEY) ?? '{}'),
      ).toMatchObject({ s: shape, u: 'nina' });
    },
  );
});
