// @vitest-environment jsdom

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type {
  AppWelcome,
  ConnectionStatus,
  WatchProvider,
} from '@tvseri.es/schemas';
import { MotionGlobalConfig } from 'motion/react';
import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { USER_DISPLAY_COOKIE_NAME } from '@/auth/cookies';
import Toaster from '@/components/ui/toast/Toaster';
import { webCardOf } from '@/lib/connections/passCard';
import { plexCardAnswer } from '@/lib/connections/plexPass';
import { toCardStatus } from '@/lib/connections/serviceCard';
import MarkingProvider from '@/lib/marking/MarkingProvider';
import { SETUP_HINT_KEY } from '@/lib/viewer/setupHintKey';
import { welcomeAnswer } from '@/lib/welcome/answer';
import { WELCOME_COPY } from '@/lib/welcome/copy';
import { historyFoot } from '@/lib/welcome/historyFoot';

import {
  EMPTY_WELCOME_CONNECTIONS,
  type WelcomeConnections,
} from '../_lib/types';
import Welcome from './Welcome';

// The last step is its own chunk: in the module cache up front, so its
// import resolves at once however busy the machine is
await import('./steps/HistoryStep');

// The boundaries: the router, the server actions and the network (fetch)

const push = vi.fn();
const refresh = vi.fn();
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
  useRouter: () => ({ push, refresh, replace: vi.fn() }),
  useSearchParams: () =>
    paramsFor(
      useSyncExternalStore(
        subscribe,
        () => window.location.search,
        () => '',
      ),
    ),
}));

const { keepUsername, updateProfile } = vi.hoisted(() => ({
  keepUsername: vi.fn(),
  updateProfile: vi.fn(),
}));
vi.mock('@/lib/welcome/actions', () => ({ keepUsername }));
vi.mock('@/lib/account/updateProfile', () => ({ updateProfile }));
vi.mock('@/lib/watchProviders/actions', () => ({
  updateCountry: vi.fn(),
  updateWatchProviders: vi.fn(),
}));

/** Answers by path; anything else fails, as offline */
let answers: Record<string, unknown> = {};
const fetchMock = vi.fn((input: RequestInfo | URL) => {
  const url = new URL(String(input), 'https://www.tvseri.es');
  return Promise.resolve(
    url.pathname in answers
      ? Response.json(answers[url.pathname])
      : new Response(null, { status: 503 }),
  );
});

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
  ...welcomeAnswer({
    generate: (() => {
      const handles = ['bright-fox', 'calm-owl'];
      let index = 0;
      return () => handles[index++ % handles.length] ?? 'bright-fox';
    })(),
    hasServices: false,
    region: 'NL',
    setup: null,
    top: null,
    username: 'nina',
  }),
  top: {
    backdrop: 'https://image.tmdb.org/t/p/w1280/top.jpg',
    backdropColor: '#122026',
    label: WELCOME_COPY.top.region,
    seriesId: 136315,
    title: 'The Bear',
  },
};

const PLEX_IDLE: WelcomeConnections = {
  broughtIn: [],
  foot: historyFoot([], false),
  plex: {
    card: plexCardAnswer({ connected: false }),
    createdAt: null,
    lastReceivedAt: null,
  },
  services: {},
};

/** Plex sending plays: the foot leads with Go to Home */
const PLEX_ON_AT = 1_762_000_000_000;
const PLEX_ON: WelcomeConnections = {
  ...PLEX_IDLE,
  foot: historyFoot([], true),
  plex: {
    card: plexCardAnswer({
      connected: true,
      createdAt: '2025-02-01T10:00:00.000Z',
      lastAccount: null,
      lastReceivedAt: PLEX_ON_AT,
      onlyAccount: null,
      paused: false,
      recent: [],
      urlWorks: true,
      week: [],
    }),
    createdAt: '2025-02-01T10:00:00.000Z',
    lastReceivedAt: PLEX_ON_AT,
  },
};

/** Netflix linked, its first sync still to start: a pass above the list */
const NETFLIX_STATUS: ConnectionStatus = {
  connected: true,
  lastSyncedAt: null,
  latest: null,
  profileName: 'Robin',
  recent: [],
  resumeFrom: null,
  status: 'ok',
  sync: null,
  total: 0,
  unresolvedCount: 0,
  week: [],
};
const NETFLIX_LINKED: WelcomeConnections = {
  ...EMPTY_WELCOME_CONNECTIONS,
  foot: historyFoot(
    [webCardOf('netflix', NETFLIX_STATUS, undefined, null)],
    false,
  ),
  services: {
    netflix: {
      card: webCardOf('netflix', NETFLIX_STATUS, undefined, {
        lastWatched: null,
        posters: [],
        week: { label: 'Your week', marks: [], title: 'This week' },
      }),
      status: toCardStatus(NETFLIX_STATUS),
    },
    prime: { card: webCardOf('prime', null, undefined, null), status: null },
  },
};

/** Netflix not linked yet: a row in the list, as the server reads it */
const NETFLIX_ROW: WelcomeConnections = {
  ...EMPTY_WELCOME_CONNECTIONS,
  services: {
    netflix: {
      card: webCardOf('netflix', null, undefined, null),
      status: null,
    },
  },
};

type Overrides = Readonly<{
  connections?: WelcomeConnections;
  device?: 'chromium' | 'computer' | 'phone';
  historyDone?: boolean;
  picked?: ReadonlyArray<WatchProvider>;
  providers?: ReadonlyArray<WatchProvider>;
}>;

const streamed = new Map<WelcomeConnections, Promise<WelcomeConnections>>();
/** One promise per connections, as the page streams them once */
const streamOf = (connections: WelcomeConnections) => {
  const known = streamed.get(connections) ?? Promise.resolve(connections);
  streamed.set(connections, known);
  return known;
};

function welcomeTree(overrides: Overrides = {}) {
  return (
    <MarkingProvider>
      <Welcome
        connections={streamOf(
          overrides.connections ?? EMPTY_WELCOME_CONNECTIONS,
        )}
        detected="NL"
        device={overrides.device ?? 'chromium'}
        historyDone={overrides.historyDone ?? false}
        picked={overrides.picked ?? []}
        providers={overrides.providers ?? PROVIDERS}
        region="NL"
        regionFrom="account"
        saved={{ name: 'Nina', username: 'nina' }}
        siteUrl="https://www.tvseri.es"
        welcome={WELCOME}
      />
      <Toaster />
    </MarkingProvider>
  );
}

const renderWelcome = (overrides: Overrides = {}) =>
  render(welcomeTree(overrides));

const setSearch = (query: string) => {
  window.history.replaceState(
    null,
    '',
    query ? `/welcome?${query}` : '/welcome',
  );
  notify();
};

const heading = (name: string) => screen.getByRole('heading', { name });
const findHeading = (name: string) => screen.findByRole('heading', { name });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const storedHint = () => {
  const raw = localStorage.getItem(SETUP_HINT_KEY);
  return raw ? JSON.parse(raw) : null;
};

const origPushState = window.history.pushState.bind(window.history);

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
  Element.prototype.setPointerCapture = () => {};
});

afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

beforeEach(() => {
  push.mockReset();
  refresh.mockReset();
  keepUsername.mockReset().mockResolvedValue({ data: undefined, ok: true });
  updateProfile.mockReset();
  answers = {};
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  localStorage.clear();
  vi.spyOn(document, 'cookie', 'get').mockReturnValue(
    `${USER_DISPLAY_COOKIE_NAME}=nina`,
  );
  window.scrollTo = vi.fn();
  window.history.pushState = (data, unused, url) => {
    origPushState(data, unused, url);
    notify();
  };
  setSearch('');
});

afterEach(() => {
  act(() => {
    toast.dismiss();
  });
});

describe('Welcome flow', () => {
  it('opens on the opening and Start moves the focus to Services’ title', () => {
    renderWelcome();
    const intro = heading(WELCOME_COPY.intro.title);
    expect(document.activeElement).not.toBe(intro);
    expect(screen.getByText(/The Bear/)).toBeTruthy();

    fireEvent.click(button('Start'));

    expect(document.activeElement).toBe(heading(WELCOME_COPY.services.title));
    expect(button(WELCOME_COPY.actions.skip)).toBeTruthy();
  });

  it('keeps the focus on the step when Back leaves with the first step', () => {
    setSearch('step=watching');
    renderWelcome();
    expect(heading(WELCOME_COPY.watching.title)).toBeTruthy();

    fireEvent.click(button('Back'));

    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    expect(document.activeElement).toBe(heading(WELCOME_COPY.services.title));

    fireEvent.click(button(WELCOME_COPY.actions.skip));
    expect(document.activeElement).toBe(heading(WELCOME_COPY.watching.title));
  });

  it('cycles username alternatives with Another one', () => {
    setSearch('step=username');
    renderWelcome();
    const input = screen.getByRole('textbox') as HTMLInputElement;
    expect(input.value).toBe('nina');

    fireEvent.click(button(WELCOME_COPY.username.another));
    expect(input.value).toBe('bright-fox');

    fireEvent.click(button(WELCOME_COPY.username.another));
    expect(input.value).toBe('calm-owl');
  });

  it('holds Continue on a username the rule refuses, and checks a new one', () => {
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
      button(WELCOME_COPY.actions.continue).getAttribute('aria-disabled'),
    ).toBe('true');

    fireEvent.change(input, { target: { value: 'quiet-reader' } });
    expect(input.getAttribute('aria-invalid')).toBe('false');
    expect(document.getElementById(hintId)?.textContent).toBe(
      'Checking tvseri.es/u/quiet-reader…',
    );
  });

  it('does not lock Continue when the availability check fails', async () => {
    setSearch('step=username');
    renderWelcome();
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'quiet-reader' },
    });
    await waitFor(() =>
      expect(
        button(WELCOME_COPY.actions.continue).getAttribute('aria-disabled'),
      ).toBeNull(),
    );
  });

  it('keeps the generated username on Continue and moves on', async () => {
    setSearch('step=username');
    renderWelcome();
    fireEvent.click(button(WELCOME_COPY.actions.continue));
    await waitFor(() => expect(keepUsername).toHaveBeenCalledTimes(1));
    // Its own chunk: in once the import resolves
    expect(await findHeading(WELCOME_COPY.history.title)).toBeTruthy();
  });

  it('rolls a username taken mid-save back, with the toast that says so', async () => {
    let answer: (value: unknown) => void = () => {};
    updateProfile.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    answers['/api/me/username-check'] = { status: 'available' };
    setSearch('step=username');
    renderWelcome();
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'quiet-reader' },
    });
    await waitFor(() =>
      expect(
        button(WELCOME_COPY.actions.continue).getAttribute('aria-disabled'),
      ).toBeNull(),
    );
    const input = screen.getByRole('textbox');
    const hintId = input.getAttribute('aria-describedby') ?? '';
    await waitFor(() =>
      expect(document.getElementById(hintId)?.textContent).toBe(
        'tvseri.es/u/quiet-reader is available',
      ),
    );

    fireEvent.click(button(WELCOME_COPY.actions.continue));
    expect(updateProfile).toHaveBeenCalledWith({
      name: 'Nina',
      username: 'quiet-reader',
    });
    // Its own chunk: in once the import resolves
    expect(await findHeading(WELCOME_COPY.history.title)).toBeTruthy();

    await act(async () => {
      answer({ error: 'taken', ok: false });
    });
    expect(await screen.findByText(WELCOME_COPY.username.taken)).toBeTruthy();

    fireEvent.click(button('Back'));
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe(
      'nina',
    );
  });

  it('draws the services’ rows on Chromium, and says Skip to Home until something connects', async () => {
    setSearch('step=history');
    // The cards wait on the streamed connections (`use`): act lets React
    // retry them once the promise is in
    await act(async () => {
      renderWelcome({
        connections: NETFLIX_ROW,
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
    });
    expect(await screen.findByText('Netflix')).toBeTruthy();
    expect(screen.getByText('Not connected')).toBeTruthy();
    expect(
      screen.getByText(
        'Crunchyroll can’t be connected yet. Mark what you watch there by hand in the steps before.',
      ),
    ).toBeTruthy();
    expect(button('Skip to Home')).toBeTruthy();
    // Setup closes for good on Home's card now (`passes-spec` §1.9)
    expect(screen.queryByRole('button', { name: 'Skip & finish' })).toBeNull();
  });

  it('draws a linked service as its pass above the list, with no wallet to lift it', async () => {
    setSearch('step=history');
    await act(async () => {
      renderWelcome({
        connections: NETFLIX_LINKED,
        device: 'chromium',
        picked: [PROVIDERS[0]!],
      });
    });
    const head = await screen.findByRole('heading', {
      level: 3,
      name: 'Netflix',
    });
    const streaming = screen.getByRole('heading', {
      name: 'Streaming services',
    });
    // The pass comes before the list's heading
    expect(
      head.compareDocumentPosition(streaming) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { expanded: false, name: /Netflix/ }),
    ).toBeNull();
    expect(screen.getByText('Prime Video')).toBeTruthy();
    expect(button('Go to Home')).toBeTruthy();
  });

  it('says Go to Home on a phone once the server has a service connected', async () => {
    setSearch('step=history');
    renderWelcome({
      connections: PLEX_ON,
      device: 'phone',
      historyDone: true,
    });
    expect(heading(WELCOME_COPY.history.computer.title)).toBeTruthy();
    // Linked, Plex is its pass, as on Connected apps: no Media server row
    expect(await screen.findByRole('heading', { name: 'Plex' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Media server' })).toBeNull();
    expect(
      await screen.findByRole('button', { name: 'Go to Home' }),
    ).toBeTruthy();
    expect(screen.getByText('Your history keeps coming in.')).toBeTruthy();
  });

  it('draws Plex unlinked as its row under Media server, on any device', async () => {
    setSearch('step=history');
    renderWelcome({ connections: PLEX_IDLE, device: 'phone' });
    expect(
      await screen.findByRole('heading', { name: 'Media server' }),
    ).toBeTruthy();
    expect(screen.getByText('Needs Plex Pass')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Plex/ })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Plex' })).toBeNull();
  });

  it('reads Finish setting up again on the last step, and leaves without deriving it', async () => {
    answers['/api/me/setup'] = { setup: { count: '4 of 5', next: 'history' } };
    setSearch('step=username');
    renderWelcome();
    fireEvent.click(button(WELCOME_COPY.actions.continue));
    await waitFor(() =>
      expect(storedHint()).toEqual({
        c: '4 of 5',
        n: 'history',
        u: 'nina',
        v: 1,
      }),
    );

    fireEvent.click(
      await screen.findByRole('button', { name: 'Skip to Home' }),
    );
    expect(push).toHaveBeenCalledWith('/');
    expect(storedHint()).toEqual({
      c: '4 of 5',
      n: 'history',
      u: 'nina',
      v: 1,
    });
  });

  it('reads Finish setting up only once the username save is in', async () => {
    let answer: (value: unknown) => void = () => {};
    keepUsername.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    answers['/api/me/setup'] = { setup: { count: '4 of 5', next: 'history' } };
    setSearch('step=username');
    renderWelcome();
    fireEvent.click(button(WELCOME_COPY.actions.continue));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const setupReads = () =>
      fetchMock.mock.calls.filter(([url]) => String(url) === '/api/me/setup');
    expect(setupReads()).toHaveLength(0);

    await act(async () => {
      answer({ data: undefined, ok: true });
    });
    await waitFor(() => expect(setupReads()).toHaveLength(1));
  });

  it('follows the server once a connect refreshes the page', async () => {
    setSearch('step=history');
    const view = { connections: PLEX_IDLE, device: 'phone' } as const;
    const { rerender } = renderWelcome(view);
    expect(
      await screen.findByRole('button', { name: 'Skip to Home' }),
    ).toBeTruthy();

    await act(async () => {
      rerender(
        welcomeTree({
          connections: PLEX_ON,
          device: 'phone',
          historyDone: true,
        }),
      );
    });

    expect(
      await screen.findByRole('button', { name: 'Go to Home' }),
    ).toBeTruthy();
  });

  it('leaves to next on Set up later', () => {
    setSearch('step=services&next=%2Fu%2Fnina');
    renderWelcome();
    fireEvent.click(button(/Set up later/));
    expect(push).toHaveBeenCalledWith('/u/nina');
  });

  it('shows a retry bar when the region’s services failed to load', () => {
    setSearch('step=services');
    renderWelcome({ providers: [] });
    expect(screen.getByRole('alert').textContent).toContain(
      WELCOME_COPY.region.failed,
    );
    fireEvent.click(button(WELCOME_COPY.search.retry));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('shows where the region came from in Services', () => {
    setSearch('step=services');
    renderWelcome();
    expect(
      screen.getByText('Services in Netherlands · from your account'),
    ).toBeTruthy();
  });

  it('offers Watched’s On your services tab only with services picked', () => {
    setSearch('step=watched');
    const { unmount } = renderWelcome({ picked: [] });
    expect(
      screen.queryByRole('button', {
        name: WELCOME_COPY.watched.tabs['on-your-services'],
      }),
    ).toBeNull();
    unmount();

    renderWelcome({ picked: [PROVIDERS[0]!] });
    expect(button(WELCOME_COPY.watched.tabs['on-your-services'])).toBeTruthy();
  });
});
