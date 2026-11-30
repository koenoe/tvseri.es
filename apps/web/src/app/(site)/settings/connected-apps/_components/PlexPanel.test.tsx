// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { USER_DISPLAY_COOKIE_NAME } from '@/auth/cookies';
import { PLEX_HINT_KEY } from '@/lib/viewer/htmlHints';
import { setCookie } from '@/test/setCookie';

import PlexPanel from './PlexPanel';

vi.mock('../actions', () => ({
  createPlexUrl: vi.fn(),
  disconnectPlex: vi.fn(),
  revealPlexUrl: vi.fn(),
  updatePlex: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast: vi.fn() }));

/** The accordion the card needs: the body always shown, the toggle inert */
vi.mock('./AppsAccordion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./AppsAccordion')>()),
  AppBody: ({ children }: Readonly<{ children: ReactNode }>) => (
    <div>{children}</div>
  ),
  AppToggle: () => (
    <button id="plex-toggle" type="button">
      Hide Plex
    </button>
  ),
}));

afterEach(() => {
  cleanup();
  setCookie(`${USER_DISPLAY_COOKIE_NAME}=; max-age=0`);
  window.localStorage.clear();
});

const panel = (connected: boolean) => (
  <PlexPanel
    account={null}
    connected={connected}
    hasUrl={connected}
    lastReceivedAt={null}
    onlyAccountId={null}
    paused={false}
    prefix="https://api.tvseri.es/webhooks/plex?token="
    scrobbles={null}
    urlWorks
  />
);

/** The body the card swaps (setup steps, or the connected parts) */
const bodyOf = (text: RegExp) =>
  screen.getAllByText(text)[0]?.closest<HTMLElement>('[style]') ?? null;

describe('PlexPanel', () => {
  it('draws its first body at once', () => {
    render(panel(false));
    const setup = screen.getByRole('button', { name: /Create/ });
    expect(setup.closest<HTMLElement>('[style*="opacity: 0"]')).toBeNull();
  });

  it('swaps the setup for the connected body as the streaming services swap theirs', () => {
    const { rerender } = render(panel(false));
    rerender(panel(true));
    // the connected body rises in from SwapIn's start
    expect(bodyOf(/Disconnect/)?.style.opacity).toBe('0');
  });

  it('leaves this browser the shape it drew, for the next hard load’s placeholder', () => {
    setCookie(`${USER_DISPLAY_COOKIE_NAME}=nina`);
    render(panel(false));
    expect(
      JSON.parse(window.localStorage.getItem(PLEX_HINT_KEY) ?? '{}'),
    ).toMatchObject({ s: 'none', u: 'nina' });
  });
});
