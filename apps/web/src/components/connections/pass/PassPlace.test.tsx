// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { expectArrival } from './arrival';
import { PassGhost } from './PassGhosts';
import PassPlace from './PassPlace';
import Wallet from './Wallet';

afterEach(cleanup);

const placeOf = (id: string) =>
  document.querySelector<HTMLElement>(`[data-wallet-pass="${id}"]`);

const lightIn = (id: string) =>
  placeOf(id)?.querySelector('[data-pass-light]') ?? null;

const face = (id: string) => (
  <PassPlace id={id} key={id}>
    <span data-testid={id} />
  </PassPlace>
);

describe('PassPlace', () => {
  it('outside a wallet, a plain box', () => {
    render(face('netflix'));
    expect(screen.getByTestId('netflix')).toBeTruthy();
    expect(placeOf('netflix')).toBeNull();
  });

  it('takes its place in the stack: behind pinned to its head, the front in the flow', () => {
    render(
      <Wallet front="prime" ids={['netflix', 'prime']}>
        {face('netflix')}
        {face('prime')}
      </Wallet>,
    );
    expect(placeOf('netflix')?.className).toContain('absolute');
    expect(placeOf('netflix')?.style.top).toBe('0px');
    expect(placeOf('prime')?.className).toContain('relative');
    expect(placeOf('prime')?.className).not.toContain('absolute');
  });

  // Plex's row issues its pass (passes-spec p3): it rises with a light
  // across its face, once, whether the wallet was drawn for it or not
  it('lights the pass just issued, once per issue', () => {
    const wallet = (ids: ReadonlyArray<string>, shown = true) => (
      <Wallet front="netflix" ids={ids}>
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
      <Wallet front="netflix" ids={['netflix']}>
        {face('netflix')}
      </Wallet>,
    );
    act(() => expectArrival('plex'));
    rerender(
      <Wallet front="netflix" ids={['plex', 'netflix']}>
        <PassGhost service="plex" />
        <PassGhost service="netflix" />
      </Wallet>,
    );
    expect(lightIn('plex')).toBeNull();
    // Behind: as tall as the stack below its head, as the real pass is
    expect(placeOf('netflix')?.className).toContain('absolute');
    expect(placeOf('netflix')?.style.top).toBe('0px');
    expect(placeOf('plex')?.className).not.toContain('absolute');
  });
});
