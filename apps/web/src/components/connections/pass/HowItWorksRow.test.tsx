// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { HowItWorksDialog } from '@/components/extension/HowItWorks';
import { stubDialogs } from '@/test/dialogs';
import HowItWorksRow from './HowItWorksRow';

beforeAll(stubDialogs);
afterEach(cleanup);

describe('HowItWorksRow', () => {
  it('opens the shipped dialog, and takes focus back as it closes', async () => {
    const user = userEvent.setup();
    render(
      <>
        <HowItWorksRow />
        <HowItWorksDialog />
      </>,
    );
    const row = screen.getByRole('button', { name: 'How it works' });
    expect(row.getAttribute('aria-haspopup')).toBe('dialog');
    expect(row.hasAttribute('aria-expanded')).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(row);
    const dialog = await screen.findByRole('dialog', { name: 'How it works' });
    await waitFor(() =>
      expect(dialog.querySelector('svg[role="img"]')).not.toBeNull(),
    );
    expect(window.location.hash).toBe('#how-it-works');

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(window.location.hash).toBe('');
    expect(document.activeElement).toBe(row);
  });
});
