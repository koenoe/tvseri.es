import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiFetch, auth } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  auth: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/auth', () => ({ default: auth }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const { loadCalendar } = await import('./calendar');

const CALENDAR = {
  days: [],
  noDateYet: { listed: [], renewed: [] },
  shows: [],
};

const profile = (viewer: 'owner' | 'visitor') =>
  ({
    accessToken: 'token',
    region: 'GB',
    user: { id: 'u1' },
    viewer,
    viewerId: viewer === 'owner' ? 'u1' : 'u2',
  }) as never;

beforeEach(() => {
  apiFetch.mockReset().mockResolvedValue(CALENDAR);
  auth.mockReset();
});

describe('loadCalendar', () => {
  it('sends the viewer’s region from the profile, the owner’s and a visitor’s alike', async () => {
    await loadCalendar(profile('owner'));
    await loadCalendar(profile('visitor'));

    expect(apiFetch.mock.calls).toEqual([
      ['/me/calendar', expect.objectContaining({ query: { region: 'GB' } })],
      [
        '/user/:id/calendar',
        expect.objectContaining({
          params: { id: 'u1' },
          query: { region: 'GB' },
        }),
      ],
    ]);
    // the API applies the owner's saved country: no `GET /me` in front
    expect(auth).not.toHaveBeenCalled();
  });
});
