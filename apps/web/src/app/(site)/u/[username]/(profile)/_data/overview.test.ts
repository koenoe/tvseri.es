import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));

vi.mock('server-only', () => ({}));
const auth = vi.hoisted(() => vi.fn());
vi.mock('@/auth', () => ({ default: auth }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const { loadOverview, loadWaitingFor } = await import('./overview');

const OWNER = {
  accessToken: 'token',
  region: 'GB',
  user: { id: 'u1' },
  viewer: 'owner',
} as never;

const WAITING = { items: [] };

beforeEach(() => {
  apiFetch.mockReset();
  auth.mockReset();
});

describe('loadOverview', () => {
  it('sends the owner’s region from the profile; the API applies their saved country first', async () => {
    apiFetch.mockResolvedValue({ upNext: [] });

    await loadOverview(OWNER);

    expect(apiFetch).toHaveBeenCalledWith(
      '/me/overview',
      expect.objectContaining({ query: { region: 'GB' } }),
    );
    // no `GET /me` waits in front of the read
    expect(auth).not.toHaveBeenCalled();
  });
});

describe('loadWaitingFor', () => {
  it('takes the waiting shows from the overview: no second computation', async () => {
    apiFetch.mockResolvedValue({ upNext: [], waitingFor: WAITING });

    expect(await loadWaitingFor(OWNER)).toEqual(WAITING);
    expect(apiFetch.mock.calls.map(([path]) => path)).toEqual(['/me/overview']);
  });

  it('fails the block when the overview lacks it, without a second read', async () => {
    apiFetch.mockResolvedValue({ upNext: [] });

    await expect(loadWaitingFor(OWNER)).rejects.toMatchObject({
      code: 'ApiInvalidResponse',
    });
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });
});
