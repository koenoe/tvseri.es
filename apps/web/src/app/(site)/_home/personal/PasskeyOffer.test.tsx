// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const actions = vi.hoisted(() => ({
  finishPasskeyAdd: vi.fn(),
  startPasskeyAdd: vi.fn(),
}));
vi.mock('@/lib/passkeys/actions', () => actions);
const browser = vi.hoisted(() => ({
  startRegistration: vi.fn(),
  supportsWebAuthn: vi.fn(() => true),
}));
vi.mock('@simplewebauthn/browser', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@simplewebauthn/browser')>()),
  startRegistration: browser.startRegistration,
}));
vi.mock('@/components/passkeys/useWebAuthnSupport', () => ({
  supportsWebAuthn: browser.supportsWebAuthn,
}));
vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: () => false,
  usePathname: () => '/',
}));

const { default: PasskeyOffer } = await import('./PasskeyOffer');

const LIST = {
  canAdd: true,
  offer: false,
  passkeys: [
    {
      createdAt: '2026-11-12T10:00:00.000Z',
      id: 'bmV3',
      lastUsedAt: null,
      name: 'iPhone',
    },
  ],
};

beforeEach(() => {
  localStorage.clear();
  actions.startPasskeyAdd.mockReset().mockResolvedValue({
    data: { challenge: 'Y2g' },
    ok: true,
  });
  actions.finishPasskeyAdd.mockReset().mockResolvedValue({
    data: LIST,
    ok: true,
  });
  browser.startRegistration.mockReset().mockResolvedValue({ id: 'bmV3' });
  browser.supportsWebAuthn.mockReturnValue(true);
});

const offer = () => screen.queryByRole('region', { name: 'Add a passkey' });

describe('the passkey offer after sign-up', () => {
  it('offers the add and a Not now', () => {
    render(<PasskeyOffer userId="u-nina" />);
    expect(offer()).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Not now' })).toBeTruthy();
  });

  // Hidden there by CSS until the pre-paint hint says it was drawn before;
  // the offer itself must be in the HTML, so that visit never shifts
  it('is in the server’s HTML, with its add, for a visit that drew it before', () => {
    const server = document.createElement('div');
    server.innerHTML = renderToString(<PasskeyOffer userId="u-nina" />);
    document.body.append(server);
    try {
      const region = within(server).getByRole('region', {
        name: 'Add a passkey',
      });
      expect(
        within(region).getByRole('button', { name: 'Add a passkey' }),
      ).toBeTruthy();
    } finally {
      server.remove();
    }
  });

  it('keeps Not now on this browser for that account only', () => {
    const { unmount } = render(<PasskeyOffer userId="u-nina" />);
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(offer()).toBeNull();
    // focus stays where the offer was, and says where it went
    expect(document.activeElement?.textContent).toBe(
      'Hidden. You can add a passkey in Settings any time.',
    );
    unmount();

    render(<PasskeyOffer userId="u-nina" />);
    expect(offer()).toBeNull();
    // nothing to announce on a later visit
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('still offers it to another account on the same browser', () => {
    localStorage.setItem('tvseries:passkey-offer-dismissed:u-nina', '1');
    render(<PasskeyOffer userId="u-sam" />);
    expect(offer()).toBeTruthy();
  });

  it('isn’t offered where the browser can’t make passkeys', () => {
    browser.supportsWebAuthn.mockReturnValue(false);
    render(<PasskeyOffer userId="u-nina" />);
    expect(offer()).toBeNull();
  });

  it('goes once the passkey is added', async () => {
    render(<PasskeyOffer userId="u-nina" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a passkey' }));
    const status = await screen.findByRole('status');
    expect(offer()).toBeNull();
    expect(status.textContent).toBe(
      'Passkey added. You’ll find it in Settings.',
    );
  });

  it('asks for a fresh sign-in, back to Home, when the last one isn’t recent', async () => {
    actions.startPasskeyAdd.mockResolvedValue({
      error: 'reauth-required',
      ok: false,
    });
    render(<PasskeyOffer userId="u-nina" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a passkey' }));
    expect(
      await screen.findByText(
        'For your security, adding a passkey needs a recent sign-in.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Sign in again' }).getAttribute('href'),
    ).toBe('/api/auth/login?returnTo=%2F&fresh=1');
    expect(offer()).toBeTruthy();
  });

  it('hands focus to the line that says where it went after Not now', () => {
    render(<PasskeyOffer userId="u-nina" />);
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    const status = screen.getByRole('status');
    expect(document.activeElement).toBe(status);
    expect(status.textContent).toBe(
      'Hidden. You can add a passkey in Settings any time.',
    );
  });

  it('says why the add failed and stays', async () => {
    actions.finishPasskeyAdd.mockResolvedValue({
      error: 'already-added',
      ok: false,
    });
    render(<PasskeyOffer userId="u-nina" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a passkey' }));
    expect(
      await screen.findByText(
        'This device already has a passkey for your account.',
      ),
    ).toBeTruthy();
    expect(offer()).toBeTruthy();
  });
});
