// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AppWelcome, WatchProvider } from '@tvseri.es/schemas';
import { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WELCOME_COPY } from '@/lib/welcome/copy';

import {
  EMPTY_WELCOME_CONNECTIONS,
  type WelcomeConnections,
} from '../_lib/types';
import Welcome from './Welcome';

const pushMock = vi.fn();
const refreshMock = vi.fn();
const replaceMock = vi.fn();
const listeners = new Set<() => void>();
const notify = () => {
  for (const listener of listeners) {
    listener();
  }
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

let cachedSearch = '';
let cachedParams = new URLSearchParams('');
const paramsFor = (search: string) => {
  if (search !== cachedSearch) {
    cachedSearch = search;
    cachedParams = new URLSearchParams(search);
  }
  return cachedParams;
};

vi.mock('next/navigation', () => ({
  usePathname: () => '/welcome',
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
    replace: replaceMock,
  }),
  useSearchParams: () => {
    const search = useSyncExternalStore(
      subscribe,
      () => window.location.search,
      () => '',
    );
    return paramsFor(search);
  },
}));

vi.mock('@/lib/marking/MarkingProvider', () => {
  const state = {
    library: { ids: null, status: 'idle' },
    series: {},
  };
  const store = {
    getState: () => state,
    subscribe: () => () => undefined,
  };
  return {
    useMarkingStore: (selector: (s: typeof state) => unknown) =>
      selector(state),
    useMarkingStoreApi: () => store,
  };
});

vi.mock('@/lib/marking/hooks', () => ({
  useLoadLibraryIds: () => undefined,
  useNextEpisode: () => null,
}));

vi.mock('@/lib/marking/useMarking', () => ({
  default: () => ({
    markSeen: vi.fn(),
    markUpTo: vi.fn(),
    toggleList: vi.fn(),
    unmarkScope: vi.fn(),
  }),
}));

vi.mock('@/lib/watchProviders/useSelectedServices', () => ({
  useSelectedServices: (initial: ReadonlyArray<WatchProvider>) => ({
    reorder: vi.fn(),
    selected: initial,
    toggle: vi.fn(),
  }),
}));

vi.mock('@/lib/region/useSavedRegion', () => ({
  useSavedRegion: (initial: string) => ({
    choose: vi.fn(),
    region: initial,
  }),
}));

vi.mock('@/lib/welcome/actions', () => ({
  keepUsername: vi.fn().mockResolvedValue({ data: undefined, ok: true }),
}));

vi.mock('@/lib/account/updateProfile', () => ({
  updateProfile: vi
    .fn()
    .mockResolvedValue({ data: { name: 'Nina', username: 'nina' }, ok: true }),
}));

vi.mock('../_lib/useSuggestions', () => ({
  default: () => ({
    grid: { items: [], nextPage: null, status: 'ready' },
    more: vi.fn(),
    retry: vi.fn(),
  }),
  forgetSuggestions: vi.fn(),
  readSuggestions: vi.fn().mockResolvedValue(null),
}));

const PROVIDERS: ReadonlyArray<WatchProvider> = [
  { id: 8, logo: '/netflix.png', logoPath: '/netflix.png', name: 'Netflix' },
  {
    id: 9,
    logo: '/prime.png',
    logoPath: '/prime.png',
    name: 'Amazon Prime Video',
  },
];

const WELCOME: AppWelcome = {
  actions: {
    back: WELCOME_COPY.actions.back,
    continue: WELCOME_COPY.actions.continue,
    continueWith: WELCOME_COPY.actions.continueWith,
    done: WELCOME_COPY.actions.done,
    later: WELCOME_COPY.actions.later,
    skip: WELCOME_COPY.actions.skip,
  },
  grid: WELCOME_COPY.grid,
  history: {
    body: WELCOME_COPY.history.body,
    link: WELCOME_COPY.history.link,
    title: WELCOME_COPY.history.title,
  },
  intro: WELCOME_COPY.intro,
  services: WELCOME_COPY.services,
  setup: null,
  steps: ['services', 'watching', 'watched', 'username', 'history'],
  top: {
    backdrop: 'https://image.tmdb.org/t/p/w1280/top.jpg',
    backdropColor: '#122026',
    label: WELCOME_COPY.top.region,
    seriesId: 136315,
    title: 'The Bear',
  },
  username: {
    alternatives: ['bright-fox', 'calm-owl'],
    another: WELCOME_COPY.username.another,
    body: WELCOME_COPY.username.body,
    current: 'nina',
    rules: WELCOME_COPY.username.rules,
    title: WELCOME_COPY.username.title,
  },
  watched: {
    allOfIt: WELCOME_COPY.watched.allOfIt,
    body: WELCOME_COPY.watched.body,
    question: WELCOME_COPY.watched.question,
    seasonNote: WELCOME_COPY.watched.seasonNote,
    seen: WELCOME_COPY.watched.seen,
    tabs: [
      { label: WELCOME_COPY.watched.tabs['top-rated'], list: 'top-rated' },
      { label: WELCOME_COPY.watched.tabs.trending, list: 'trending' },
    ],
    title: WELCOME_COPY.watched.title,
    upToSeason: WELCOME_COPY.watched.upToSeason,
  },
  watching: {
    answers: WELCOME_COPY.watching.answers,
    body: WELCOME_COPY.watching.body,
    datesLater: WELCOME_COPY.watching.datesLater,
    notOut: WELCOME_COPY.watching.notOut,
    picked: WELCOME_COPY.watching.picked,
    question: WELCOME_COPY.watching.question,
    title: WELCOME_COPY.watching.title,
    upTo: WELCOME_COPY.watching.upTo,
  },
};

function renderWelcome(
  overrides: Readonly<{
    connections?: WelcomeConnections;
    device?: 'chromium' | 'computer' | 'phone';
    picked?: ReadonlyArray<WatchProvider>;
    providers?: ReadonlyArray<WatchProvider>;
  }> = {},
) {
  return render(
    <Welcome
      connections={overrides.connections ?? EMPTY_WELCOME_CONNECTIONS}
      detected="NL"
      device={overrides.device ?? 'chromium'}
      picked={overrides.picked ?? []}
      providers={overrides.providers ?? PROVIDERS}
      region="NL"
      regionFrom="account"
      saved={{ name: 'Nina', username: 'nina' }}
      welcome={WELCOME}
    />,
  );
}

const origPushState = window.history.pushState.bind(window.history);

beforeEach(() => {
  pushMock.mockReset();
  refreshMock.mockReset();
  replaceMock.mockReset();
  window.scrollTo = vi.fn();
  window.history.pushState = (data, unused, url) => {
    origPushState(data, unused, url);
    notify();
  };
  window.history.replaceState(null, '', '/welcome');
  notify();
});

const setSearch = (query: string) => {
  window.history.replaceState(
    null,
    '',
    query ? `/welcome?${query}` : '/welcome',
  );
  notify();
};

afterEach(cleanup);

describe('Welcome flow', () => {
  it('opens on Intro with Start and moves into Services on click', () => {
    renderWelcome();
    expect(
      screen.getByRole('heading', { name: WELCOME_COPY.intro.title }),
    ).toBeTruthy();
    expect(screen.getByText(/The Bear/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    expect(
      screen.getByRole('heading', { name: WELCOME_COPY.services.title }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: WELCOME_COPY.actions.skip }),
    ).toBeTruthy();
  });

  it('opens directly on a requested step and navigates back and forth', () => {
    setSearch('step=watching');
    renderWelcome();
    expect(
      screen.getByRole('heading', { name: WELCOME_COPY.watching.title }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      screen.getByRole('heading', { name: WELCOME_COPY.services.title }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: WELCOME_COPY.actions.skip }),
    );
    expect(
      screen.getByRole('heading', { name: WELCOME_COPY.watching.title }),
    ).toBeTruthy();
  });

  it('cycles username alternatives with Another one', () => {
    setSearch('step=username');
    renderWelcome();
    const input = screen.getByRole('textbox') as HTMLInputElement;
    expect(input.value).toBe('nina');

    fireEvent.click(
      screen.getByRole('button', { name: WELCOME_COPY.username.another }),
    );
    expect(input.value).toBe('bright-fox');

    fireEvent.click(
      screen.getByRole('button', { name: WELCOME_COPY.username.another }),
    );
    expect(input.value).toBe('calm-owl');
  });

  it('renders inline Connected apps panels on Chromium and computer copy card on phone', () => {
    setSearch('step=history');
    renderWelcome({
      device: 'chromium',
      picked: [
        PROVIDERS[0]!,
        {
          id: 283,
          logo: '/crunchyroll.png',
          logoPath: '/crunchyroll.png',
          name: 'Crunchyroll',
        },
      ],
    });
    const openNetflix = screen.getByRole('button', { name: 'Open Netflix' });
    expect(openNetflix.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(openNetflix);
    expect(openNetflix.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen.getByText(
        'Crunchyroll can’t be connected yet. Mark what you watch there by hand in the steps before.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: WELCOME_COPY.actions.doneForNow }),
    ).toBeTruthy();

    cleanup();
    renderWelcome({
      connections: {
        broughtIn: [
          {
            poster: 'https://image.tmdb.org/t/p/w342/bear.jpg',
            seriesId: 136315,
            title: 'The Bear',
          },
        ],
        services: {
          netflix: {
            status: {
              connected: true,
              lastSyncedAt: 1_700_000_000_000,
              latest: null,
              profileName: 'Nina',
              resumeFrom: null,
              status: 'ok',
              sync: null,
              total: 42,
              unresolvedCount: 0,
            },
            syncNow: false,
          },
        },
      },
      device: 'chromium',
      picked: [PROVIDERS[0]!],
    });
    expect(
      screen.getByRole('heading', { name: 'Brought in · 1' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: WELCOME_COPY.actions.done }),
    ).toBeTruthy();

    cleanup();
    renderWelcome({ device: 'phone' });
    expect(
      screen.getByRole('heading', {
        name: WELCOME_COPY.history.computer.title,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: WELCOME_COPY.history.computer.copy }),
    ).toBeTruthy();
  });

  it('leaves to next on Set up later', () => {
    setSearch('step=services&next=%2Fu%2Fnina');
    renderWelcome();
    fireEvent.click(screen.getByRole('button', { name: /Set up later/ }));
    expect(pushMock).toHaveBeenCalledWith('/u/nina');
  });

  it('shows a retry bar when region services failed to load', () => {
    setSearch('step=services');
    renderWelcome({ providers: [] });
    expect(screen.getByRole('alert').textContent).toContain(
      WELCOME_COPY.region.failed,
    );
    fireEvent.click(
      screen.getByRole('button', { name: WELCOME_COPY.search.retry }),
    );
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('shows username validation error tone and checking state cleanly', () => {
    setSearch('step=username');
    renderWelcome();
    const input = screen.getByRole('textbox') as HTMLInputElement;
    expect(
      screen.getByText('Your profile is at tvseri.es/u/nina'),
    ).toBeTruthy();

    fireEvent.change(input, { target: { value: 'ab' } });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const hintId = input.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(hintId)?.textContent).toBe(
      'At least 3 characters',
    );
    expect(
      screen
        .getByRole('button', {
          name: WELCOME_COPY.actions.continue,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true');

    fireEvent.change(input, { target: { value: 'quiet-reader' } });
    expect(input.getAttribute('aria-invalid')).toBe('false');
    expect(document.getElementById(hintId)?.textContent).toBe(
      'Checking tvseri.es/u/quiet-reader…',
    );
  });

  it('shows the region origin in Services', () => {
    setSearch('step=services');
    renderWelcome();
    expect(
      screen.getByText('Services in Netherlands · from your account'),
    ).toBeTruthy();
  });

  it('derives the Watched step On your services tab from live picked services', () => {
    setSearch('step=watched');
    renderWelcome({ picked: [] });
    expect(
      screen.queryByRole('button', {
        name: WELCOME_COPY.watched.tabs['on-your-services'],
      }),
    ).toBeNull();

    cleanup();
    renderWelcome({ picked: [PROVIDERS[0]!] });
    expect(
      screen.getByRole('button', {
        name: WELCOME_COPY.watched.tabs['on-your-services'],
      }),
    ).toBeTruthy();
  });
});
