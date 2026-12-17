// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RailPairingProvider, RailPairingSlot } from '../rail/RailPairing';
import { ServiceProvider } from '../ServiceContext';
import PassPairing from './PassPairing';

type Pairing = ComponentProps<typeof PassPairing>['pairing'];

const pairing = (overrides: Partial<Pairing> = {}): Pairing => ({
  cancel: vi.fn(),
  code: 'K7QM42XD',
  confirming: true,
  connect: vi.fn(),
  countdown: { left: 600, text: '10:00' },
  expired: false,
  forget: vi.fn(),
  linked: null,
  minting: false,
  notice: null,
  reopen: vi.fn(),
  syncing: false,
  syncNow: vi.fn(),
  ...overrides,
});

afterEach(cleanup);

describe('PassPairing', () => {
  it('confirms in place without a rail (the welcome): the code, Open the extension, Cancel', () => {
    const live = pairing();
    const { container } = render(
      <div data-testid="row">
        <PassPairing name="Netflix" pairing={live} service="netflix" />
      </div>,
    );
    const card = screen.getByRole('region', { name: 'Connect Netflix' });
    expect(container.querySelector('[data-testid=row]')?.contains(card)).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(live.cancel).toHaveBeenCalledTimes(1);
  });

  it('keeps the shipped body for a code that ran out, rail or not', () => {
    // The shipped body reads its service as the pass hands it down
    render(
      <ServiceProvider service="netflix">
        <PassPairing
          name="Netflix"
          pairing={pairing({ confirming: false, expired: true })}
          service="netflix"
        />
      </ServiceProvider>,
    );
    expect(screen.getByRole('button', { name: /new code/i })).toBeTruthy();
  });

  it('goes to the rail’s slot where the page has one', () => {
    const { container } = render(
      <RailPairingProvider>
        <aside data-testid="rail">
          <RailPairingSlot />
        </aside>
        <div data-testid="row">
          <PassPairing name="Netflix" pairing={pairing()} service="netflix" />
        </div>
      </RailPairingProvider>,
    );
    const card = screen.getByRole('region', { name: 'Connect Netflix' });
    expect(container.querySelector('[data-testid=rail]')?.contains(card)).toBe(
      true,
    );
  });

  it('draws no card without a code', () => {
    render(
      <PassPairing
        name="Netflix"
        pairing={pairing({ code: null })}
        service="netflix"
      />,
    );
    expect(screen.queryByRole('region')).toBeNull();
  });
});
