// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PlexAccountActions from './PlexAccountActions';

vi.mock('../actions', () => ({
  createPlexUrl: vi.fn(),
  disconnectPlex: vi.fn(),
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
});
