// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { VersusPair, VersusSide } from '@tvseri.es/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { forgetViewer } from '@/components/menu/displayCookie';
import MotionProvider from '@/components/motion/MotionProvider';
import { SIGN_IN_MESSAGE } from '@/lib/marking/copy';
import MarkingProvider from '@/lib/marking/MarkingProvider';
import { viewerFetch } from '@/lib/marking/testing/viewerFetch';
import { setCookie } from '@/test/setCookie';
import VersusDeck from './VersusDeck';

const showToast = vi.fn();
vi.mock(import('@/lib/marking/actions'), async (importOriginal) => ({
  ...(await importOriginal()),
  setInList: () => Promise.resolve({ data: undefined, ok: true as const }),
}));
vi.mock('@/components/ui/toast/showToast', () => ({
  showToast: (...args: unknown[]) => showToast(...args),
}));

const side = (id: number, title: string): VersusSide => ({
  episodes: 8,
  id,
  posterImage: `https://image.tmdb.org/t/p/w342/p${id}.jpg`,
  seasons: 1,
  slug: title.toLowerCase(),
  title,
  voteAverage: 8,
  years: '2020',
});

const PAIRS: ReadonlyArray<VersusPair> = [
  { left: side(1, 'Dark'), right: side(2, 'Devs') },
  { left: side(3, 'Silo'), right: side(4, 'Severance') },
];

const signIn = () => {
  setCookie('__tvseries_user=nina; Path=/');
};

const renderDeck = () =>
  render(
    <MarkingProvider>
      <VersusDeck pairs={PAIRS} />
    </MarkingProvider>,
  );

const poster = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  // the page's "signed in?" answer is cached per page: start each test afresh
  forgetViewer();
});

afterEach(() => {
  vi.unstubAllGlobals();
  showToast.mockReset();
});

describe('Versus: tap the one you would start', () => {
  it('chooses a poster and swaps the hint for the actions', () => {
    renderDeck();
    expect(screen.getByText('Tap the one you would start')).toBeTruthy();

    fireEvent.click(poster('Dark'));

    expect(poster('Dark').getAttribute('aria-pressed')).toBe('true');
    expect(poster('Devs').getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByText('Tap the one you would start')).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Open Dark' }).getAttribute('href'),
    ).toBe('/1/dark');
    expect(
      screen.getByRole('button', {
        name: 'Watchlist: add Dark to your watchlist',
      }).textContent,
    ).toBe('Watchlist');
    expect(screen.getByText('You would start Dark')).toBeTruthy();
  });

  it('switches to the other poster, and clears when the chosen one is tapped again', () => {
    renderDeck();
    fireEvent.click(poster('Dark'));
    fireEvent.click(poster('Devs'));

    expect(poster('Devs').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('link', { name: 'Open Devs' })).toBeTruthy();

    fireEvent.click(poster('Devs'));

    expect(poster('Devs').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('Tap the one you would start')).toBeTruthy();
  });

  it('“Another pair” shows the next pair, unchosen, and wraps around', () => {
    renderDeck();
    fireEvent.click(poster('Dark'));
    fireEvent.click(screen.getByRole('button', { name: 'Another pair' }));

    expect(poster('Silo').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('Tap the one you would start')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Another pair' }));
    expect(poster('Dark')).toBeTruthy();
  });

  it('signed out: every pair, the card shown, and Watchlist asks to sign in', () => {
    renderDeck();
    expect(poster('Dark')).toBeTruthy();

    fireEvent.click(poster('Dark'));
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Watchlist: add Dark to your watchlist',
      }),
    );

    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: SIGN_IN_MESSAGE }),
    );
  });

  it('signed in: adding to the watchlist presses the button and keeps the pair', async () => {
    signIn();
    vi.stubGlobal('fetch', viewerFetch());
    renderDeck();

    fireEvent.click(poster('Dark'));
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Watchlist: add Dark to your watchlist',
      }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole('button', {
          name: 'On watchlist: remove Dark from your watchlist',
        }).textContent,
      ).toBe('On watchlist'),
    );
    expect(poster('Dark').getAttribute('aria-pressed')).toBe('true');
  });

  it('“Another pair”: the pair before’s names and rows leave out of reach as the next pair’s arrive', () => {
    render(
      <MotionProvider>
        <MarkingProvider>
          <VersusDeck pairs={PAIRS} />
        </MarkingProvider>
      </MotionProvider>,
    );
    const another = screen.getByRole('button', { name: 'Another pair' });
    fireEvent.pointerEnter(another);
    fireEvent.click(another);

    // the posters' names: the shown pair's only, to the eye and to the ear
    expect(poster('Silo')).toBeTruthy();
    expect(poster('Severance')).toBeTruthy();
    // the rows: the old table fades where it stood, inert
    const old = screen.getByRole('table', {
      hidden: true,
      name: 'Dark and Devs',
    });
    expect(old.closest('[inert]')).not.toBe(null);
    const next = screen.getByRole('table', { name: 'Silo and Severance' });
    expect(next.closest('[inert]')).toBe(null);
  });
});
