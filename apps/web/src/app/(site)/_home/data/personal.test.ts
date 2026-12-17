import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ViewerContext } from '@/auth/viewerContext';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('@/components/up-next/loadUpNextArt', () => ({
  loadUpNextArt: vi.fn(async () => null),
}));

const {
  getContinueWatching,
  getSetup,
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

describe('getSetup', () => {
  const PARTS = {
    history: false,
    services: true,
    username: false,
    watched: false,
    watching: false,
  };
  const OPEN = { doneCount: 1, hidden: false, parts: PARTS, welcomeSeen: true };
  const session = (createdAt: string) =>
    ({
      accessToken: 'token',
      user: { createdAt, id: 'user-1' },
    }) as Parameters<typeof getSetup>[0];
  const fresh = session(new Date().toISOString());
  const answer = (body: unknown, status = 200) => {
    const fetch = vi.fn(async () => Response.json(body, { status }));
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };

  beforeEach(() => {
    vi.stubEnv('API_URL', 'https://api.test');
    vi.stubEnv('API_KEY', 'key');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('words a new member’s open setup, with the step Continue opens', async () => {
    answer(OPEN);
    await expect(getSetup(fresh, 'GB')).resolves.toMatchObject({
      count: '1 of 5 done',
      line: 'What you’re watching next · 1 of 5 done',
      next: 'watching',
      title: 'Finish setting up',
    });
  });

  it('is nothing once the API hides it', async () => {
    answer({ ...OPEN, hidden: true });
    await expect(getSetup(fresh, 'GB')).resolves.toBeNull();
  });

  it('reads setup for established accounts too (the API decides hidden)', async () => {
    const fetch = answer(OPEN);
    const old = session('2025-01-01T00:00:00.000Z');
    await expect(getSetup(old, 'GB')).resolves.toMatchObject({
      next: 'watching',
    });
    expect(fetch).toHaveBeenCalled();
  });

  it('reads nothing once Home’s connections show a connected service', async () => {
    const fetch = answer(OPEN);
    await expect(
      getSetup(fresh, 'GB', [{ service: 'netflix', status: 'ok' }]),
    ).resolves.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  // Quiet by design: Continue watching below it still draws
  // not known (undefined), never closed (null): the slot draws nothing and
  // nothing that waits for a closed setup takes its place
  it('a failed or broken read is not known, never the slot’s failed state', async () => {
    answer({ error: 'boom' }, 500);
    await expect(getSetup(fresh, 'GB')).resolves.toBeUndefined();
    answer({ hidden: false });
    await expect(getSetup(fresh, 'GB')).resolves.toBeUndefined();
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
