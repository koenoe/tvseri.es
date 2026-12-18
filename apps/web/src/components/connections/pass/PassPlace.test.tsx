// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppBrand } from '@/lib/connections/services';
import { phoneWallet } from '@/test/phoneWallet';
import { expectArrival } from './arrival';
import { PassGhost } from './PassGhosts';
import PassPlace from './PassPlace';
import Wallet from './Wallet';

vi.mock('next/navigation', async () =>
  (await import('@/test/phoneWallet')).navigation(),
);

afterEach(cleanup);

const placeOf = (id: AppBrand) =>
  document.querySelector<HTMLElement>(`[data-wallet-pass="${id}"]`);

const turnOf = (id: AppBrand) =>
  placeOf(id)?.style.getPropertyValue('--wallet-at');

const lightIn = (id: AppBrand) =>
  placeOf(id)?.querySelector('[data-pass-light]') ?? null;

const face = (id: AppBrand) => (
  <PassPlace id={id} key={id}>
    <span data-testid={id} />
  </PassPlace>
);

phoneWallet();

describe('PassPlace', () => {
  it('outside a wallet, a plain box', () => {
    render(face('netflix'));
    expect(screen.getByTestId('netflix')).toBeTruthy();
    expect(placeOf('netflix')).toBeNull();
  });

  it('takes its place in the stack: its turn, and the last one whole', () => {
    render(
      <Wallet ids={['netflix', 'prime']}>
        {face('netflix')}
        {face('prime')}
      </Wallet>,
    );
    expect(turnOf('netflix')).toBe('0');
    expect(placeOf('netflix')?.dataset.last).toBeUndefined();
    expect(turnOf('prime')).toBe('1');
    expect(placeOf('prime')?.dataset.last).toBe('');
  });

  // Plex's row issues its pass (passes-spec p3): it rises with a light
  // across its face, once, whether the wallet was drawn for it or not
  it('lights the pass just issued, once per issue', () => {
    const wallet = (ids: ReadonlyArray<AppBrand>, shown = true) => (
      <Wallet ids={ids}>
        {ids.map((id) => (id === 'plex' && !shown ? null : face(id)))}
      </Wallet>
    );
    const { rerender } = render(wallet(['netflix']));
    act(() => expectArrival('plex'));
    rerender(wallet(['plex', 'netflix']));
    expect(lightIn('plex')).not.toBeNull();
    expect(lightIn('netflix')).toBeNull();

    // Drawn again in the same wallet (its slot streamed anew): no second rise
    rerender(wallet(['plex', 'netflix'], false));
    rerender(wallet(['plex', 'netflix']));
    expect(lightIn('plex')).toBeNull();
  });

  it('its ghost holds the same place and never rises', () => {
    const { rerender } = render(
      <Wallet ids={['netflix']}>{face('netflix')}</Wallet>,
    );
    act(() => expectArrival('plex'));
    rerender(
      <Wallet ids={['plex', 'netflix']}>
        <PassGhost service="plex" />
        <PassGhost service="netflix" />
      </Wallet>,
    );
    expect(lightIn('plex')).toBeNull();
    expect([turnOf('plex'), turnOf('netflix')]).toEqual(['0', '1']);
    expect(placeOf('netflix')?.dataset.last).toBe('');
  });
});
