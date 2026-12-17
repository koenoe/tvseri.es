// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { cancelArrival, expectArrival } from './arrival';
import Wallet from './Wallet';
import { useWalletSlot } from './WalletContext';

function Slot({ id }: Readonly<{ id: string }>) {
  const slot = useWalletSlot(id);
  return (
    <div
      className={slot?.place.className}
      data-arriving={slot?.arrival ? '' : undefined}
      data-depth={slot?.depth}
      data-open={slot?.open ? '' : undefined}
      data-pressable={slot?.press ? '' : undefined}
      data-testid={id}
      style={slot?.place.style}
    />
  );
}

afterEach(cleanup);

describe('Wallet', () => {
  it('stacks the heads 96 apart with the newest in front, either way', () => {
    for (const still of [false, true]) {
      render(
        <Wallet
          front="prime"
          ids={['netflix', 'prime', 'hbomax']}
          still={still}
        >
          <Slot id="netflix" />
          <Slot id="prime" />
          <Slot id="hbomax" />
        </Wallet>,
      );
      expect(screen.getByTestId('prime').dataset.depth).toBe('front');
      expect(screen.getByTestId('netflix').style.top).toBe('0px');
      expect(screen.getByTestId('hbomax').style.top).toBe('96px');
      cleanup();
    }
  });

  it('opens pages and brings heads forward; a still one (the welcome) has nothing to press and no page', () => {
    const { container, rerender } = render(
      <Wallet front="prime" ids={['netflix', 'prime']}>
        <Slot id="netflix" />
        <Slot id="prime" />
      </Wallet>,
    );
    expect(screen.getByTestId('prime').dataset.pressable).toBe('');
    expect(container.querySelector('[id$="-page"]')).not.toBeNull();

    rerender(
      <Wallet front="prime" ids={['netflix', 'prime']} still>
        <Slot id="netflix" />
        <Slot id="prime" />
      </Wallet>,
    );
    expect(screen.getByTestId('prime').dataset.pressable).toBeUndefined();
    expect(screen.getByTestId('netflix').dataset.pressable).toBeUndefined();
    expect(container.querySelector('[id$="-page"]')).toBeNull();
  });

  // Plex's row issues its pass: the refresh brings it into the wallet,
  // which puts it in front with its page open (passes-spec p3)
  it('brings a pass just issued to the front, its page open, once', () => {
    const wallet = (ids: ReadonlyArray<string>) => (
      <Wallet front="netflix" ids={ids}>
        {ids.map((id) => (
          <Slot id={id} key={id} />
        ))}
      </Wallet>
    );
    const { container, rerender } = render(wallet(['netflix']));
    act(() => expectArrival('plex'));
    expect(screen.getByTestId('netflix').dataset.depth).toBe('front');

    rerender(wallet(['plex', 'netflix']));
    expect(screen.getByTestId('plex').dataset.depth).toBe('front');
    expect(screen.getByTestId('plex').dataset.open).toBe('');
    // It rises into its place (`PassPlace`); the rest only make room
    expect(screen.getByTestId('plex').dataset.arriving).toBe('');
    expect(screen.getByTestId('netflix').dataset.arriving).toBeUndefined();
    expect(container.querySelector('[data-open-pass="plex"]')).not.toBeNull();

    // Landed once: a later visit's wallet keeps its own front, nothing open
    cleanup();
    render(wallet(['plex', 'netflix']));
    expect(screen.getByTestId('netflix').dataset.depth).toBe('front');
    expect(screen.getByTestId('plex').dataset.open).toBeUndefined();
    expect(screen.getByTestId('plex').dataset.arriving).toBeUndefined();
  });

  // s4: a service's pass is issued to the front, closed (its face asks How far back)
  it('brings a service just linked to the front, rising, its page closed', () => {
    const wallet = (ids: ReadonlyArray<string>) => (
      <Wallet front="prime" ids={ids}>
        {ids.map((id) => (
          <Slot id={id} key={id} />
        ))}
      </Wallet>
    );
    const { rerender } = render(wallet(['prime']));
    act(() => expectArrival('netflix', { open: false }));
    rerender(wallet(['prime', 'netflix']));
    expect(screen.getByTestId('netflix').dataset.depth).toBe('front');
    expect(screen.getByTestId('netflix').dataset.arriving).toBe('');
    expect(screen.getByTestId('netflix').dataset.open).toBeUndefined();
  });

  // The welcome: its face carries the URL and steps, as no page can open
  it('brings a pass just issued to the front of a still wallet, never open', () => {
    const wallet = (ids: ReadonlyArray<string>) => (
      <Wallet front="netflix" ids={ids} still>
        {ids.map((id) => (
          <Slot id={id} key={id} />
        ))}
      </Wallet>
    );
    const { rerender } = render(wallet(['netflix']));
    act(() => expectArrival('plex'));
    rerender(wallet(['plex', 'netflix']));
    expect(screen.getByTestId('plex').dataset.depth).toBe('front');
    expect(screen.getByTestId('plex').dataset.open).toBeUndefined();

    // Landed there: Settings' wallet later keeps its own front
    cleanup();
    render(
      <Wallet front="netflix" ids={['plex', 'netflix']}>
        <Slot id="plex" />
        <Slot id="netflix" />
      </Wallet>,
    );
    expect(screen.getByTestId('netflix').dataset.depth).toBe('front');
  });

  it('brings nothing in when the write failed', () => {
    const wallet = (ids: ReadonlyArray<string>) => (
      <Wallet front="netflix" ids={ids}>
        {ids.map((id) => (
          <Slot id={id} key={id} />
        ))}
      </Wallet>
    );
    const { rerender } = render(wallet(['netflix']));
    act(() => {
      expectArrival('plex');
      cancelArrival('plex');
    });
    rerender(wallet(['plex', 'netflix']));
    expect(screen.getByTestId('netflix').dataset.depth).toBe('front');
  });

  // Its page hid the rest of Connected apps (`data-wallet-hides`): once
  // the pass leaves (a Disconnect), nothing may stay open
  it('shuts the page of a pass that left', () => {
    const wallet = (ids: ReadonlyArray<string>) => (
      <Wallet front="plex" ids={ids} opened="plex">
        {ids.map((id) => (
          <Slot id={id} key={id} />
        ))}
      </Wallet>
    );
    const { container, rerender } = render(wallet(['plex', 'netflix']));
    expect(container.querySelector('[data-open-pass]')).not.toBeNull();
    rerender(wallet(['netflix']));
    expect(container.querySelector('[data-open-pass]')).toBeNull();
    expect(screen.getByTestId('netflix').dataset.open).toBeUndefined();
  });
});
