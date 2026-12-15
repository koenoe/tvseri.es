// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ServiceAccountActions from './ServiceAccountActions';
import { ServiceProvider } from './ServiceContext';

const disconnectConnection = vi.fn();
const keepInServices = vi.fn();
vi.mock('@/lib/connections/actions', () => ({
  disconnectConnection: (...args: unknown[]) => disconnectConnection(...args),
  keepInServices: (...args: unknown[]) => keepInServices(...args),
}));
const toast = vi.fn();
vi.mock('@/components/ui/toast/showToast', () => ({
  showToast: (input: unknown) => toast(input),
}));

beforeEach(() => {
  disconnectConnection.mockReset();
  keepInServices.mockReset();
  toast.mockReset();
});
afterEach(cleanup);

const open = (signedOut: boolean) => {
  render(
    <ServiceProvider service="netflix">
      <ServiceAccountActions onDisconnected={vi.fn()} signedOut={signedOut} />
    </ServiceProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
  return screen.getByRole('checkbox', {
    name: 'Also remove Netflix from Your services',
  }) as HTMLInputElement;
};

describe('Disconnect: Also remove … from Your services', () => {
  it('is ticked for a signed-out service: likely a cancelled subscription', () => {
    expect(open(true).checked).toBe(true);
  });

  it('is left unticked for one that syncs: the member still has it', () => {
    expect(open(false).checked).toBe(false);
  });

  it('sends the tick with the Disconnect, and offers to undo the removal', async () => {
    disconnectConnection.mockResolvedValue({
      data: { removedAt: 2 },
      ok: true,
    });
    keepInServices.mockResolvedValue({ data: undefined, ok: true });
    const box = open(true);
    expect(box.checked).toBe(true);
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Disconnect Netflix' }),
      );
    });
    expect(disconnectConnection).toHaveBeenCalledWith('netflix', true);
    const shown = toast.mock.calls.at(-1)?.[0] as {
      action: { label: string; onClick: () => void };
      title: string;
    };
    expect(shown.title).toBe(
      'Netflix disconnected and removed from Your services',
    );
    expect(shown.action.label).toBe('Undo');
    await act(async () => shown.action.onClick());
    expect(keepInServices).toHaveBeenCalledWith('netflix', 2);
  });

  it('unticked, disconnects alone, as before', async () => {
    disconnectConnection.mockResolvedValue({
      data: { removedAt: null },
      ok: true,
    });
    open(false);
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Disconnect Netflix' }),
      );
    });
    expect(disconnectConnection).toHaveBeenCalledWith('netflix', false);
    expect(toast).toHaveBeenLastCalledWith({
      title: 'Netflix disconnected: nothing more syncs',
    });
  });
});

describe('Disconnect: focus', () => {
  it('goes to the card’s toggle once the Disconnect is done: the row and its trigger leave', async () => {
    disconnectConnection.mockResolvedValue({
      data: { removedAt: null },
      ok: true,
    });
    render(
      <ServiceProvider service="netflix">
        <button id="netflix-toggle" type="button">
          Open Netflix
        </button>
        <ServiceAccountActions onDisconnected={vi.fn()} signedOut={false} />
      </ServiceProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Disconnect Netflix' }),
      );
    });
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Open Netflix' }),
    );
  });
});
