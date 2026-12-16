// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { MotionGlobalConfig } from 'motion/react';
import type { ReactNode } from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { welcomeAnswer } from '@/lib/welcome/answer';
import type { WelcomeCard } from '@/lib/welcome/card';

import PickerPanel from './PickerPanel';

vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => (
    // biome-ignore lint/performance/noImgElement: test double for next/image
    <img alt={alt} />
  ),
}));

// The dialog's shell (native <dialog>, grow motion) isn't what's under test
vi.mock('@/components/ui/dialog/LargeDialog', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

const card: WelcomeCard = {
  ageRating: null,
  backdrop: null,
  backdropColor: null,
  genres: 'Drama',
  id: 1396,
  imdbId: null,
  logo: null,
  offers: [],
  overview: 'A teacher turns.',
  rating: null,
  seasons: 8,
  service: null,
  title: 'Breaking Bad',
  year: '2008',
};

/** The card's season count, set per test (a one-season series), or still loading */
const shape = { loading: false, seasons: 8 };
vi.mock('../../_lib/useSeriesCard', () => ({
  default: () =>
    shape.loading ? undefined : { ...card, seasons: shape.seasons },
}));
vi.mock('./useSeriesSeed', () => ({
  default: () => ({ failed: false, retry: () => undefined, view: undefined }),
}));
// The episode picker reads the marking store; its panel is the seam here
/** The one episode the stub picker offers */
const E1 = { episodeNumber: 1, seasonNumber: 1 };
vi.mock('./UpToPicker', () => ({
  default: function StubPicker({
    onPick,
  }: Readonly<{ onPick: (ref: typeof E1) => void }>) {
    const pick = () => onPick(E1);
    return (
      <PickerPanel
        note="Marks it and everything before it."
        title="Which episode did you watch last?"
      >
        <button onClick={pick} type="button">
          E1
        </button>
      </PickerPanel>
    );
  },
}));

import SeriesCard from './SeriesCard';

const welcome = welcomeAnswer({
  generate: () => 'calm-otter-1',
  hasServices: false,
  region: 'GB',
  setup: null,
  top: null,
  username: 'calm-otter-1',
});

const tile: AppWelcomeTile = {
  backdropColor: '#122026',
  poster: null,
  premiere: null,
  seasons: 8,
  seriesId: 1396,
  slug: 'breaking-bad',
  state: null,
  subline: null,
  title: 'Breaking Bad',
};

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});
afterEach(() => {
  cleanup();
  shape.loading = false;
  shape.seasons = 8;
});

const renderCard = (mode: 'watched' | 'watching', onAnswer = vi.fn()) =>
  render(
    <SeriesCard
      mode={mode}
      onAnswer={onAnswer}
      onClose={vi.fn()}
      tile={tile}
      welcome={welcome}
    />,
  );

/** A press from the keyboard: the key, then the click it makes */
const pressWithKeyboard = (element: HTMLElement) => {
  fireEvent.keyDown(element, { key: 'Enter' });
  act(() => {
    element.click();
  });
};

describe('SeriesCard focus as its stages swap', () => {
  it('moves focus to the episode picker’s question after I’m up to…, never to the page', () => {
    renderCard('watching');
    pressWithKeyboard(screen.getByRole('button', { name: 'I’m up to…' }));
    const question = screen.getByRole('heading', {
      name: 'Which episode did you watch last?',
    });
    expect(document.activeElement).toBe(question);
  });

  it('gives focus back to I’m up to… after Back', () => {
    renderCard('watching');
    pressWithKeyboard(screen.getByRole('button', { name: 'I’m up to…' }));
    pressWithKeyboard(screen.getByRole('button', { name: 'Back' }));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'I’m up to…' }),
    );
  });

  it('does the same for Watched’s Pick a season', () => {
    renderCard('watched');
    pressWithKeyboard(screen.getByRole('button', { name: 'Pick a season' }));
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: welcome.watched.question }),
    );
    pressWithKeyboard(screen.getByRole('button', { name: 'Back' }));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Pick a season' }),
    );
  });

  it('focuses without a ring after a pointer press', () => {
    renderCard('watching');
    const upTo = screen.getByRole('button', { name: 'I’m up to…' });
    fireEvent.pointerDown(upTo);
    act(() => {
      upTo.click();
    });
    const question = screen.getByRole('heading', {
      name: 'Which episode did you watch last?',
    });
    expect(document.activeElement).toBe(question);
    expect(question.dataset.quietFocus).toBe('');
  });
});

describe('SeriesCard season stops', () => {
  // The signed-off look: 40px stops, no reach that would grow the scroll
  it('draw a 40px stop with nothing reaching past it', () => {
    renderCard('watched');
    pressWithKeyboard(screen.getByRole('button', { name: 'Pick a season' }));
    const classes = screen
      .getByRole('button', { name: 'Season 1' })
      .className.split(' ');
    expect(classes).toContain('min-h-10');
    expect(classes.some((name) => name.startsWith('after:'))).toBe(false);
  });
});

describe('SeriesCard on Watched: All of it, or where it stopped', () => {
  const button = (name: string) => screen.queryByRole('button', { name });

  it('labels the stops Stopped after S1… for every season but the last, which is All of it', () => {
    shape.seasons = 4;
    renderCard('watched');
    expect(button(welcome.watched.allOfIt)).not.toBeNull();
    for (const label of ['S1', 'S2', 'S3']) {
      expect(button(`Stopped after ${label}`), label).not.toBeNull();
    }
    expect(button('Stopped after S4')).toBeNull();
    expect(button(welcome.watched.stoppedPartWay)).toBeNull();
  });

  it('offers Stopped part way… on a one-season series, opening the episode picker with focus and Back as I’m up to…', () => {
    shape.seasons = 1;
    renderCard('watched');
    expect(button(welcome.watched.allOfIt)).not.toBeNull();
    expect(screen.queryByRole('button', { name: /^Stopped after/ })).toBeNull();
    const partWay = screen.getByRole('button', {
      name: welcome.watched.stoppedPartWay,
    });
    pressWithKeyboard(partWay);
    expect(document.activeElement).toBe(
      screen.getByRole('heading', {
        name: 'Which episode did you watch last?',
      }),
    );
    pressWithKeyboard(screen.getByRole('button', { name: 'Back' }));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: welcome.watched.stoppedPartWay }),
    );
  });

  // Owner decision 16 Dec: the episode picked on Watched ends the history
  it('answers the episode picked on Watched as a stop there, on Watching as I’m up to', () => {
    shape.seasons = 1;
    const onWatched = vi.fn();
    renderCard('watched', onWatched);
    pressWithKeyboard(
      screen.getByRole('button', { name: welcome.watched.stoppedPartWay }),
    );
    pressWithKeyboard(screen.getByRole('button', { name: 'E1' }));
    expect(onWatched).toHaveBeenCalledWith(tile, {
      kind: 'stopAt',
      ref: { episodeNumber: 1, seasonNumber: 1 },
    });
    cleanup();
    const onWatching = vi.fn();
    renderCard('watching', onWatching);
    pressWithKeyboard(screen.getByRole('button', { name: 'I’m up to…' }));
    pressWithKeyboard(screen.getByRole('button', { name: 'E1' }));
    expect(onWatching).toHaveBeenCalledWith(tile, {
      kind: 'upTo',
      ref: { episodeNumber: 1, seasonNumber: 1 },
    });
  });

  it('says under the stops that they go on Stopped, and not where only All of it shows', () => {
    shape.seasons = 2;
    renderCard('watched');
    expect(screen.getByText(welcome.watched.stopNote)).toBeTruthy();
    cleanup();
    shape.seasons = 0;
    renderCard('watched');
    expect(screen.queryByText(welcome.watched.stopNote)).toBeNull();
  });

  // the row takes its shape on the first frame: nothing moves when the card lands
  it('draws the choices from the tile’s season count while the card loads', () => {
    shape.loading = true;
    renderCard('watched');
    expect(button('Stopped after S7')).toBeNull();
    // the tile's 8 seasons are more than fit as buttons
    expect(button(welcome.watched.pickSeason)).not.toBeNull();
    expect(screen.getByText(welcome.watched.stopNote)).toBeTruthy();
  });
});
