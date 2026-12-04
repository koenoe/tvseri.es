import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ViewerContext } from '@/auth/viewerContext';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('@/components/up-next/loadUpNextArt', () => ({
  loadUpNextArt: vi.fn(async () => null),
}));

const {
  getContinueWatching,
  getGetStarted,
  readAsViewer,
  readThisWeek,
  viewerSession,
} = await import('./personal');

const USER = { id: 'user-1', username: 'rae' };

/** A verified viewer whose profile (`GET /me`) answers `profile` */
const viewer = (profile: Promise<unknown>): ViewerContext => ({
  accessToken: 'token',
  id: 'user-1',
  user: () => profile as ReturnType<ViewerContext['user']>,
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('viewerSession', () => {
  it('is the viewer with their profile', async () => {
    await expect(viewerSession(viewer(Promise.resolve(USER)))).resolves.toEqual(
      { accessToken: 'token', user: USER },
    );
  });

  it('is null signed out', async () => {
    await expect(viewerSession(null)).resolves.toBeNull();
  });

  it('fails when a verified viewer’s profile can’t be read', async () => {
    await expect(viewerSession(viewer(Promise.resolve(null)))).rejects.toThrow(
      'The signed-in viewer could not be read',
    );
  });
});

describe('readAsViewer', () => {
  it('starts the read from the token while GET /me is on its way', async () => {
    let resolveProfile: (value: unknown) => void = () => {};
    const profile = new Promise((resolve) => {
      resolveProfile = resolve;
    });
    const read = vi.fn(async () => 'row');
    const result = readAsViewer(viewer(profile), read);
    await vi.waitFor(() => expect(read).toHaveBeenCalledWith('token'));
    resolveProfile(USER);
    await expect(result).resolves.toBe('row');
  });

  it('reads nothing signed out', async () => {
    const read = vi.fn();
    await expect(readAsViewer(null, read)).resolves.toBeNull();
    expect(read).not.toHaveBeenCalled();
  });

  it('fails when the profile fails, so the row shows its failed state', async () => {
    await expect(
      readAsViewer(viewer(Promise.resolve(null)), async () => 'row'),
    ).rejects.toThrow('The signed-in viewer could not be read');
  });
});

describe('getGetStarted', () => {
  const NEW = {
    doneAt: null,
    doneCount: 0,
    hidden: false,
    steps: { alreadySeen: false, history: false, services: false },
  };
  const session = {
    accessToken: 'token',
    user: { createdAt: new Date().toISOString(), id: 'user-1' },
  } as Parameters<typeof getGetStarted>[0];
  const answer = (body: unknown) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(body)),
    );

  beforeEach(() => {
    vi.stubEnv('API_URL', 'https://api.test');
    vi.stubEnv('API_KEY', 'key');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('reads a new user’s status', async () => {
    answer(NEW);
    await expect(getGetStarted(session)).resolves.toEqual(NEW);
  });

  it('an answer without its steps fails like any failed read (the slot’s failed state), never a half status', async () => {
    answer({ hidden: false });
    await expect(getGetStarted(session)).rejects.toMatchObject({
      code: 'ApiInvalidResponse',
      name: 'ApiError',
    });
  });
});

describe('getContinueWatching', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', 'https://api.test');
    vi.stubEnv('API_KEY', 'key');
  });

  it('draws the first 8 shows and counts every one in progress', async () => {
    const upNext = Array.from({ length: 11 }, (_, index) => ({
      seriesId: index + 1,
    }));
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ upNext })),
    );

    const data = await getContinueWatching('token');

    expect(data?.items).toHaveLength(8);
    expect(data?.count).toBe(11);
  });
});

describe('readThisWeek', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', 'https://api.test');
    vi.stubEnv('API_KEY', 'key');
  });

  it('reads the overview in the region its caller resolved', async () => {
    const fetch = vi.fn(async () => Response.json({ comingUp: [] }));
    vi.stubGlobal('fetch', fetch);

    await readThisWeek('token', 'GB');

    const [url] = fetch.mock.calls[0] as unknown as [string];
    expect(new URL(url).searchParams.get('region')).toBe('GB');
  });
});
