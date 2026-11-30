// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import ServicesEditor from './ServicesEditor';

const PROVIDERS = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  logo: `https://image.tmdb.org/t/p/w92/${i + 1}.jpg`,
  logoPath: `/${i + 1}.jpg`,
  name: `Service ${i + 1}`,
}));

vi.mock('@/lib/watchProviders/actions', () => ({
  updateCountry: vi.fn(async () => ({ ok: true })),
  updateWatchProviders: vi.fn(async () => ({ ok: true })),
}));
vi.mock('@/lib/region/useRegion', () => ({
  refreshRegion: vi.fn(async () => undefined),
}));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast: vi.fn() }));

function setup(detected: string | null = 'NL') {
  render(
    <ServicesEditor
      detected={detected}
      initialRegion="GB"
      initialSelected={[]}
      providers={[]}
    />,
  );
  const change = screen.getByRole('button', { name: 'Change' });
  return { change, user: userEvent.setup() };
}

/** Where Change's `aria-controls` points, if anywhere */
const controlled = (button: HTMLElement) => {
  const id = button.getAttribute('aria-controls');
  return id === null ? null : document.getElementById(id);
};

describe('ServicesEditor', () => {
  it('after "Use Netherlands" the strip goes and focus lands on Change', async () => {
    const { change, user } = setup('NL');

    await user.click(screen.getByRole('button', { name: 'Use Netherlands' }));

    expect(document.activeElement).toBe(change);
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Use Netherlands' }),
      ).toBeNull(),
    );
  });

  it('Change points only at a country list that is there', async () => {
    const { change, user } = setup(null);
    expect(change.getAttribute('aria-controls')).toBeNull();

    await user.click(change);
    // while the list's code loads there's only its skeleton
    if (change.getAttribute('aria-controls') !== null) {
      expect(controlled(change)).not.toBeNull();
    }
    const dialog = await screen.findByRole('dialog', {
      name: 'Choose your country',
    });
    expect(controlled(change)).toBe(dialog);

    await user.keyboard('{Escape}');
    expect(change.getAttribute('aria-controls')).toBeNull();
  });

  it('Show all opens every popular service, and Show fewer folds them again', async () => {
    render(
      <ServicesEditor
        detected={null}
        initialRegion="GB"
        initialSelected={[]}
        providers={PROVIDERS}
      />,
    );
    const user = userEvent.setup();
    const tiles = () => screen.getAllByRole('button', { name: /^Add Service/ });
    const more = screen.getByRole('button', { name: 'Show all 12' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(tiles()).toHaveLength(7);

    await user.click(more);
    expect(screen.getByRole('button', { name: 'Show fewer' })).toBe(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(tiles()).toHaveLength(12);

    await user.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect(tiles()).toHaveLength(7));
  });
});
