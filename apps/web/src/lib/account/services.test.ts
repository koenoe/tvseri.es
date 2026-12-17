import { beforeEach, describe, expect, it, vi } from 'vitest';
import { viewerWith } from '@/auth/testing/viewerContext';
import { ApiError } from '@/lib/api/client';

vi.mock('server-only', () => ({}));

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const { setCountryFor, setServicesFor } = await import('./services');

const netflix = { id: 8, logoPath: '/netflix.jpg', name: 'Netflix' };

beforeEach(() => {
  apiFetch.mockReset();
});

describe('setServicesFor', () => {
  it('saves the whole list with the viewer’s token, answering with the list the API kept', async () => {
    const ctx = viewerWith({});
    const prime = { ...netflix, id: 9, name: 'Amazon Prime Video' };
    apiFetch.mockResolvedValue({ watchProviders: [prime, netflix] });
    expect(await setServicesFor(ctx, { watchProviders: [netflix] })).toEqual([
      prime,
      netflix,
    ]);
    expect(apiFetch).toHaveBeenCalledWith('/me/watch-providers', {
      accessToken: 'token-rae',
      body: { watchProviders: [netflix] },
      method: 'PUT',
      schema: expect.anything(),
    });
    // the token is enough: no `GET /me`
    expect(ctx.user).not.toHaveBeenCalled();
  });

  // The caller words it: the web's action, or the app's door, where an
  // `AccountGone` must stay the sign-out
  it('throws the API’s failure', async () => {
    const gone = new ApiError(401, 'AccountGone');
    apiFetch.mockRejectedValue(gone);
    await expect(
      setServicesFor(viewerWith({}), { watchProviders: [] }),
    ).rejects.toBe(gone);
  });
});

describe('setCountryFor', () => {
  it('saves the country with the viewer’s token', async () => {
    apiFetch.mockResolvedValue({});
    await setCountryFor(viewerWith({}), 'NL');
    expect(apiFetch).toHaveBeenCalledWith('/me', {
      accessToken: 'token-rae',
      body: { country: 'NL' },
      method: 'PUT',
    });
  });

  it('throws the API’s failure', async () => {
    const gone = new ApiError(401, 'AccountGone');
    apiFetch.mockRejectedValue(gone);
    await expect(setCountryFor(viewerWith({}), 'NL')).rejects.toBe(gone);
  });
});
