// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { RowSyncFact } from '@/lib/connections/rowSync';
import ServicesEditor from './ServicesEditor';

// Ids past TMDB's connectable ones (8 is Netflix): plain services
const PROVIDERS = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1001,
  logo: `https://image.tmdb.org/t/p/w92/${i + 1}.jpg`,
  logoPath: `/${i + 1}.jpg`,
  name: `Service ${i + 1}`,
}));

const NO_FACTS = Promise.resolve({});

/** What this browser's extension can do: tests set it per case */
let extensionCheck = 'present';
vi.mock('@/lib/extension/useExtension', () => ({
  default: () => ({ check: extensionCheck, id: null }),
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
      browser="supported"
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

  // The country list arrives through a lazy import; loaded once up front so a
  // busy machine's first import can't outlast findByRole's wait
  beforeAll(async () => {
    await import('@/components/services/CountryCombobox');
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
        browser="supported"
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
    const PLEX = tmdb(538, 'Plex');
    const BBC = tmdb(38, 'BBC iPlayer');
    const HBO = tmdb(1899, 'HBO Max');

    /** A linked row's line, its pass's status: receiving unless said */
    const linked = (
      line: Partial<Extract<RowSyncFact, { linked: true }>>,
    ): RowSyncFact => ({
      after: '',
      at: null,
      dot: 'receiving',
      linked: true,
      problem: false,
      text: '',
      ...line,
    });

    const show = async (
      region = 'GB',
      providers = [NETFLIX, PRIME, DISNEY, CHANNEL_4, BBC],
    ) => {
      await act(async () => {
        render(
          <ServicesEditor
            browser="supported"
            detected={null}
            initialRegion={region}
            initialSelected={[
              NETFLIX,
              PRIME,
              DISNEY,
              CHANNEL_4,
              BBC,
              HBO,
              PLEX,
            ]}
            providers={providers}
            syncFacts={Promise.resolve({
              bbc: linked({ text: 'Syncing' }),
              disney: linked({
                at: Date.UTC(2026, 10, 28, 12),
                text: 'Last synced ',
              }),
              hbomax: { linked: false },
              netflix: linked({
                dot: 'need',
                problem: true,
                text: 'Signed out · reconnect',
              }),
              plex: linked({ text: 'Receiving' }),
              prime: linked({ dot: 'running', text: 'Syncing · Robin' }),
            })}
          />,
        );
      });
      await screen.findByText('Syncing · Robin');
    };

    it('a connected row says where it stands and leads to its card, with no ×', async () => {
      await show();
      expect(screen.getByText('Signed out · reconnect')).toBeDefined();
      expect(
        screen
          .getByRole('link', { name: 'Manage Netflix in Connected apps' })
          .getAttribute('href'),
      ).toBe('/settings/connected-apps?app=netflix');
      expect(
        screen.queryByRole('button', { name: 'Remove Netflix' }),
      ).toBeNull();
    });

    it('marks each line with its pass’s dot', async () => {
      await show();
      const dotOf = (text: string) =>
        screen
          .getByText(text)
          .closest('[data-row-line]')
          ?.querySelector('[data-dot]')
          ?.getAttribute('data-dot');
      expect(dotOf('Signed out · reconnect')).toBe('need');
      expect(dotOf('Syncing · Robin')).toBe('running');
    });

    it('keeps Netflix with Ads its own row: its own name, removable, no Netflix sync line', async () => {
      const NETFLIX_ADS = tmdb(1796, 'Netflix Standard with Ads');
      await act(async () => {
        render(
          <ServicesEditor
            browser="supported"
            detected={null}
            initialRegion="GB"
            initialSelected={[NETFLIX, NETFLIX_ADS]}
            providers={[NETFLIX, NETFLIX_ADS]}
            syncFacts={Promise.resolve({
              netflix: linked({ text: 'Syncing' }),
            })}
          />,
        );
      });
      await screen.findByText('Syncing');
      expect(screen.getAllByText('Syncing')).toHaveLength(1);
      expect(
        screen.getAllByRole('link', {
          name: 'Manage Netflix in Connected apps',
        }),
      ).toHaveLength(1);
      expect(
        screen.getByRole('button', {
          name: 'Remove Netflix Standard with Ads',
        }),
      ).toBeDefined();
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

    it('says when a manual-sync service last synced, as its pass does', async () => {
      extensionCheck = 'present';
      await show();
      // the moment fills in after hydration, inside the same line
      expect(document.body.textContent).toMatch(/Last synced \S/);
      expect(
        screen.getByRole('link', { name: 'Manage Disney+ in Connected apps' }),
      ).toBeDefined();
    });

    it('gives a connected media server’s Plex ↗ alone, as any connected service', async () => {
      await show();
      expect(
        screen.getByRole('link', { name: 'Manage Plex in Connected apps' }),
      ).toBeDefined();
      expect(screen.queryByRole('button', { name: 'Remove Plex' })).toBeNull();
    });

    it('offers to connect one that isn’t, which can still be removed', async () => {
      await show();
      // the name starts with the words on the pill (WCAG 2.5.3)
      const connect = screen.getByRole('link', {
        name: 'Connect to sync for HBO Max',
      });
      expect(connect.getAttribute('href')).toBe(
        '/settings/connected-apps?app=hbomax',
      );
      expect(connect.hasAttribute('aria-label')).toBe(false);
      expect(
        screen.getByRole('button', { name: 'Remove HBO Max' }),
      ).toBeDefined();
    });

    it('asks for a newer extension where this one can’t sync it by hand', async () => {
      extensionCheck = 'outdated';
      await show();
      expect(screen.getByText('Update the extension')).toBeDefined();
      extensionCheck = 'present';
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
