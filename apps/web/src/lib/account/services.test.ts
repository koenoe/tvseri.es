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
    expect(
      await setServicesFor(ctx, { watchProviders: [netflix] }),
    ).toMatchObject({ data: [prime, netflix], ok: true });
    expect(apiFetch).toHaveBeenCalledWith('/me/watch-providers', {
      accessToken: 'token-rae',
      body: { watchProviders: [netflix] },
      method: 'PUT',
      schema: expect.anything(),
    });
    // the token is enough: no `GET /me`
    expect(ctx.user).not.toHaveBeenCalled();
  });

  it('answers a failure without the API’s text', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    apiFetch.mockRejectedValue(new ApiError(500, 'secret'));
    expect(
      await setServicesFor(viewerWith({}), { watchProviders: [] }),
    ).toEqual({ error: 'failed', ok: false });
  });
});

describe('setCountryFor', () => {
  it('saves the country with the viewer’s token', async () => {
    apiFetch.mockResolvedValue({});
    expect(await setCountryFor(viewerWith({}), 'NL')).toMatchObject({
      ok: true,
    });
    expect(apiFetch).toHaveBeenCalledWith('/me', {
      accessToken: 'token-rae',
      body: { country: 'NL' },
      method: 'PUT',
    });
  });

  it('is signed out on the API’s 401', async () => {
    apiFetch.mockRejectedValue(new ApiError(401));
    expect(await setCountryFor(viewerWith({}), 'NL')).toEqual({
      error: 'unauthenticated',
      ok: false,
    });
  });
});
