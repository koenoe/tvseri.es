// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WatchProvider } from '@tvseri.es/schemas';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { welcomeAnswer } from '@/lib/welcome/answer';

import { EMPTY_WELCOME_CONNECTIONS, type WelcomeView } from '../../_lib/types';
import ServicesStep from './ServicesStep';

/** The saved region as the page has it: a pick makes it pending until saved */
const saved = { pending: false, region: 'GB' };
const choose = vi.fn((code: string) => {
  saved.pending = true;
  saved.region = code;
});
vi.mock('@/lib/region/useSavedRegion', () => ({
  useSavedRegion: () => ({
    choose,
    committed: saved.region,
    pending: saved.pending,
    region: saved.region,
  }),
}));
vi.mock('../../_lib/TilesContext', () => ({
  useRescope: () => async () => null,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const provider = (id: number, name: string): WatchProvider => ({
  id,
  logo: `https://image.tmdb.org/t/p/w92/${id}.jpg`,
  logoPath: `/${id}.jpg`,
  name,
});
const NETFLIX = provider(8, 'Netflix');
const BBC = provider(38, 'BBC iPlayer');
const VIDEOLAND = provider(72, 'Videoland');

const WELCOME = welcomeAnswer({
  generate: () => 'bright-fox',
  hasServices: true,
  region: 'GB',
  setup: null,
  top: null,
  username: 'nina',
});

const viewIn = (
  region: string,
  providers: ReadonlyArray<WatchProvider>,
): WelcomeView => ({
  connections: EMPTY_WELCOME_CONNECTIONS,
  detected: null,
  device: 'chromium',
  historyDone: false,
  picked: [BBC, NETFLIX],
  providers,
  region,
  regionFrom: 'account',
  saved: { name: 'Nina', username: 'nina' },
  siteUrl: 'https://www.tvseri.es',
  welcome: WELCOME,
});

const SERVICES = {
  committed: [BBC, NETFLIX],
  reorder: vi.fn(),
  selected: [BBC, NETFLIX],
  toggle: vi.fn(),
};

const step = (view: WelcomeView) => (
  <ServicesStep
    onTop={vi.fn()}
    services={SERVICES as never}
    top={null}
    view={view}
  />
);

const NOTE = 'BBC iPlayer isn’t offered in Netherlands, so it’s left out.';

describe('ServicesStep: a region switch names the picked services it leaves out', () => {
  // The country list arrives through a lazy import
  beforeAll(async () => {
    await import('@/components/services/CountryCombobox');
  });
  beforeEach(() => {
    saved.pending = false;
    saved.region = 'GB';
  });

  it('names them once the new country’s services are on the page, and drops the note on Undo', async () => {
    // BBC iPlayer was picked before; the UK list here lacks it too, so only
    // the gate keeps the old country's list from being named under the new
    const uk = viewIn('GB', [NETFLIX]);
    const { rerender } = render(step(uk));
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /^Change region/ }));
    await user.click(
      await screen.findByRole('option', { name: /^Netherlands/ }),
    );
    expect(choose).toHaveBeenCalledWith('NL', true);

    // saving, then saved but the page's services still the old country's
    rerender(step(uk));
    expect(screen.queryByText(NOTE)).toBeNull();
    saved.pending = false;
    rerender(step(uk));
    expect(screen.queryByText(NOTE)).toBeNull();

    rerender(step(viewIn('NL', [NETFLIX, VIDEOLAND])));
    expect(screen.getByRole('status').textContent).toBe(NOTE);

    // Undo puts the United Kingdom back
    saved.region = 'GB';
    await act(async () => rerender(step(uk)));
    expect(screen.queryByText(NOTE)).toBeNull();
  });
});

describe('ServicesStep: a pick under another region’s id', () => {
  beforeEach(() => {
    saved.pending = false;
    saved.region = 'NL';
  });

  it('shows the region’s tile picked, and a tap toggles that service', async () => {
    const primeUk = provider(9, 'Amazon Prime Video');
    const primeNl = provider(119, 'Prime Video');
    const toggle = vi.fn();
    render(
      <ServicesStep
        onTop={vi.fn()}
        services={
          {
            ...SERVICES,
            committed: [primeUk],
            selected: [primeUk],
            toggle,
          } as never
        }
        top={null}
        view={viewIn('NL', [NETFLIX, primeNl, VIDEOLAND])}
      />,
    );
    const tile = screen.getByRole('button', { name: /Prime Video/ });
    expect(tile.getAttribute('aria-pressed')).toBe('true');
    expect(
      screen
        .getByRole('button', { name: /Netflix/ })
        .getAttribute('aria-pressed'),
    ).toBe('false');

    await userEvent.setup().click(tile);
    expect(toggle).toHaveBeenCalledWith(primeNl);
  });
});
