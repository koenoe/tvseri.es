// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RailPairingProvider, RailPairingSlot } from '../rail/RailPairing';
import type usePairing from '../usePairing';
import useInlinePairing from './useInlinePairing';

type Pairing = ReturnType<typeof usePairing>;

const base: Pairing = {
  cancel: vi.fn(),
  code: null,
  confirming: false,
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
};

/** A row that shows a code in its place, as ServicePass's row branch does */
function Row() {
  const [code, setCode] = useState<string | null>(null);
  const pairing = {
    ...base,
    cancel: () => setCode(null),
    code,
    connect: () => setCode('K7QM42XD'),
  };
  const inline = useInlinePairing(pairing);
  if (inline.shown) {
    return (
      <button onClick={inline.pairing.cancel} type="button">
        Cancel
      </button>
    );
  }
  return (
    <button onClick={pairing.connect} ref={inline.rowRef} type="button">
      Netflix
    </button>
  );
}

afterEach(cleanup);

describe('useInlinePairing', () => {
  it('puts the code in the row’s place without a rail, and Cancel brings focus back to the row', () => {
    render(<Row />);
    fireEvent.click(screen.getByRole('button', { name: 'Netflix' }));
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(screen.queryByRole('button', { name: 'Netflix' })).toBeNull();
    act(() => cancel.focus());
    fireEvent.click(cancel);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Netflix' }),
    );
  });

  it('leaves the row in place where the page has a rail', () => {
    render(
      <RailPairingProvider>
        <RailPairingSlot />
        <Row />
      </RailPairingProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Netflix' }));
    expect(screen.getByRole('button', { name: 'Netflix' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });

  it('takes no focus on a row’s first mount', () => {
    render(<Row />);
    expect(document.activeElement).toBe(document.body);
  });
});
