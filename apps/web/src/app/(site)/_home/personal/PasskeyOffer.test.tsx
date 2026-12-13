// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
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

  it('stays hidden in the server’s HTML unless the pre-paint hint matches', () => {
    const html = renderToString(<PasskeyOffer userId="u-nina" />);
    expect(html).toContain('hidden [html[data-home-sync]_&amp;]:flex');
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
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Add a passkey' })),
    );
    expect(offer()).toBeNull();
    expect(screen.getByRole('status').textContent).toBe(
      'Passkey added. You’ll find it in Settings.',
    );
  });

  it('says why the add failed and stays', async () => {
    actions.finishPasskeyAdd.mockResolvedValue({
      error: 'already-added',
      ok: false,
    });
    render(<PasskeyOffer userId="u-nina" />);
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Add a passkey' })),
    );
    expect(offer()).toBeTruthy();
    expect(
      screen.getByText('This device already has a passkey for your account.'),
    ).toBeTruthy();
  });
});
