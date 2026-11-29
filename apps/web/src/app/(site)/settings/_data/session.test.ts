import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.fn();
const missingUser = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/auth', () => ({ default: () => auth() }));
vi.mock('@/auth/missingUser', () => ({ missingUser: () => missingUser() }));
vi.mock('@/auth/viewer', () => ({ getViewer: vi.fn() }));
// `unauthorized()` throws Next's own error, which a line must let through
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  unauthorized: () => {
    throw Object.assign(new Error('NEXT_HTTP_ERROR_FALLBACK;401'), {
      digest: 'NEXT_HTTP_ERROR_FALLBACK;401',
    });
  },
}));

const { getSettingsSessionOrNull } = await import('./session');

beforeEach(() => {
  auth.mockReset();
  missingUser.mockReset();
});

describe('getSettingsSessionOrNull: a line of the settings frame', () => {
  it('is the session when the account reads', async () => {
    auth.mockResolvedValue({ accessToken: 't', user: { username: 'ada' } });
    expect(await getSettingsSessionOrNull()).toEqual({
      accessToken: 't',
      user: { username: 'ada' },
    });
  });

  it('is null when the account can’t be read (a /me blip), instead of throwing', async () => {
    auth.mockResolvedValue({ accessToken: 't', user: null });
    missingUser.mockResolvedValue('failed');
    expect(await getSettingsSessionOrNull()).toBeNull();
  });

  it('is still the 401 when signed out', async () => {
    auth.mockResolvedValue({ accessToken: null, user: null });
    missingUser.mockResolvedValue('unauthenticated');
    await expect(getSettingsSessionOrNull()).rejects.toMatchObject({
      digest: 'NEXT_HTTP_ERROR_FALLBACK;401',
    });
  });
});
