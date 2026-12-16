import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/series/trending', () => ({
  loadTrendingShows: vi.fn(async () => []),
}));
vi.mock('@/lib/series/topRated', () => ({
  loadTopRatedShows: vi.fn(async () => []),
}));

const { setupKnownClosed, viewerSetup } = await import('./viewerSetup');

const OPEN = {
  doneCount: 1,
  hidden: false,
  parts: {
    history: false,
    services: true,
    username: false,
    watched: false,
    watching: false,
  },
  welcomeSeen: true,
};
const MEMBER = { createdAt: '2026-12-15T09:00:00.000Z', username: 'nina' };
const CONNECTION = { service: 'netflix', status: 'signed-out' };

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

describe('setupKnownClosed', () => {
  it('is closed once dismissed, whatever else is known', () => {
    const user = { ...MEMBER, welcomeDismissedAt: 1 };
    expect(setupKnownClosed({ user })).toBe(true);
    expect(setupKnownClosed({ connections: [], user })).toBe(true);
  });

  it('is closed with any stored connection, a signed-out one too', () => {
    expect(setupKnownClosed({ connections: [CONNECTION], user: MEMBER })).toBe(
      true,
    );
  });

  it('is not known without connections, or when they could not be read', () => {
    expect(setupKnownClosed({ connections: [], user: MEMBER })).toBe(false);
    expect(setupKnownClosed({ connections: null, user: MEMBER })).toBe(false);
    expect(setupKnownClosed({ user: MEMBER })).toBe(false);
  });
});

describe('viewerSetup', () => {
  it('asks the API when the page knows nothing that closes it', async () => {
    const fetch = answer(OPEN);
    await expect(
      viewerSetup('token', { connections: [], user: MEMBER }),
    ).resolves.toMatchObject({ handle: 'nina', next: 'watching' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('reads nothing for a dismissed or connected member', async () => {
    const fetch = answer(OPEN);
    await expect(
      viewerSetup('token', { user: { ...MEMBER, welcomeDismissedAt: 1 } }),
    ).resolves.toBeNull();
    await expect(
      viewerSetup('token', { connections: [CONNECTION], user: MEMBER }),
    ).resolves.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  // not known is not closed: nothing that waits for a closed setup (the
  // passkey offer) may take the card's place
  it('a failed read is not known, never closed', async () => {
    answer({ error: 'boom' }, 500);
    await expect(
      viewerSetup('token', { user: MEMBER }),
    ).resolves.toBeUndefined();
  });
});
