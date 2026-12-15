// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PlexAccountActions from './PlexAccountActions';

const ok = () => Promise.resolve({ data: undefined, ok: true });
vi.mock('@/lib/connections/actions', () => ({
  createPlexUrl: () => ok(),
  disconnectPlex: () => ok(),
}));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast: vi.fn() }));

afterEach(cleanup);

describe('PlexAccountActions', () => {
  // Both can't be undone: the old URL stops working, or the scrobbles stop
  it.each([
    ['New URL', 'Create a new URL'],
    ['Disconnect', 'Disconnect Plex'],
  ])('confirms %s as a destructive action', (trigger, confirm) => {
    render(
      <PlexAccountActions onDisconnected={vi.fn()} onRegenerated={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole('button', { name: trigger }));
    expect(screen.getByRole('button', { name: confirm }).dataset.tone).toBe(
      'danger',
    );
  });

  // the row's buttons leave with it: focus must not fall to the page
  it.each([
    ['New URL', 'New URL', 'Create a new URL'],
    ['Disconnect', 'Open Plex', 'Disconnect Plex'],
  ])('confirming %s hands focus to “%s”', async (trigger, focused, confirm) => {
    render(
      <>
        <button id="plex-toggle" type="button">
          Open Plex
        </button>
        <PlexAccountActions onDisconnected={vi.fn()} onRegenerated={vi.fn()} />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: trigger }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: confirm }));
    });
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: focused }),
    );
  });
});
