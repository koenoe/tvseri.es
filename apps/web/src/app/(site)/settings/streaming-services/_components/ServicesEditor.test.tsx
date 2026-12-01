// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import ServicesEditor from './ServicesEditor';

// Ids past TMDB's connectable ones (8 is Netflix): plain services
const PROVIDERS = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1001,
  logo: `https://image.tmdb.org/t/p/w92/${i + 1}.jpg`,
  logoPath: `/${i + 1}.jpg`,
  name: `Service ${i + 1}`,
}));

const NO_FACTS = Promise.resolve({});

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
      syncFacts={NO_FACTS}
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
        syncFacts={NO_FACTS}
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

  describe('Your services: if it syncs, it’s one of your services', () => {
    const tmdb = (id: number, name: string) => ({
      id,
      logo: `https://image.tmdb.org/t/p/w92/${id}.jpg`,
      logoPath: `/${id}.jpg`,
      name,
    });
    const NETFLIX = tmdb(8, 'Netflix');
    const PRIME = tmdb(9, 'Amazon Prime Video');
    const DISNEY = tmdb(337, 'Disney Plus');
    const CHANNEL_4 = tmdb(103, 'Channel 4');
    const BBC = tmdb(38, 'BBC iPlayer');

    const show = async (
      region = 'GB',
      providers = [NETFLIX, PRIME, DISNEY, CHANNEL_4, BBC],
    ) => {
      await act(async () => {
        render(
          <ServicesEditor
            detected={null}
            initialRegion={region}
            initialSelected={[NETFLIX, PRIME, DISNEY, CHANNEL_4, BBC]}
            providers={providers}
            syncFacts={Promise.resolve({
              bbc: { linked: true, tone: 'syncing', words: 'Syncing' },
              disney: { linked: false },
              netflix: {
                linked: true,
                tone: 'problem',
                words: 'Needs you · signed out',
              },
              prime: { linked: true, tone: 'syncing', words: 'Syncing · Koen' },
            } as const)}
          />,
        );
      });
      await screen.findByText('Syncing · Koen');
    };

    it('a connected row says where it stands and leads to its card, with no ×', async () => {
      await show();
      expect(screen.getByText('Needs you · signed out')).toBeDefined();
      expect(
        screen
          .getByRole('link', { name: 'Manage Netflix in Connected apps' })
          .getAttribute('href'),
      ).toBe('/settings/connected-apps?app=netflix');
      expect(
        screen.queryByRole('button', { name: 'Remove Netflix' }),
      ).toBeNull();
    });

    it('calls a connectable service by its app’s name', async () => {
      await show();
      expect(
        screen.getByRole('link', {
          name: 'Manage Prime Video in Connected apps',
        }),
      ).toBeDefined();
      expect(screen.queryByText('Amazon Prime Video')).toBeNull();
    });

    it('offers to connect one that isn’t, which can still be removed', async () => {
      await show();
      expect(
        screen
          .getByRole('link', { name: 'Connect Disney+ to sync' })
          .getAttribute('href'),
      ).toBe('/settings/connected-apps?app=disney');
      expect(
        screen.getByRole('button', { name: 'Remove Disney+' }),
      ).toBeDefined();
    });

    it('leaves a service that can’t sync as it was: × and no line', async () => {
      await show();
      expect(
        screen.getByRole('button', { name: 'Remove Channel 4' }),
      ).toBeDefined();
      expect(
        screen.getByText(
          /Connected services stay in your list while they sync/,
        ),
      ).toBeDefined();
    });

    it('says a synced service Where to watch can’t show in the region', async () => {
      await show('NL', [NETFLIX, PRIME, DISNEY]);
      expect(
        screen.getByText('Syncing · not on Where to watch in the Netherlands'),
      ).toBeDefined();
    });
  });
});
