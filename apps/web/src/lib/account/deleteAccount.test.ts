import { beforeEach, describe, expect, it, vi } from 'vitest';
import { viewerWith } from '@/auth/testing/viewerContext';
import { ApiError } from '@/lib/api/client';

vi.mock('server-only', () => ({}));

const { apiFetch, expireDeletedUser } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  expireDeletedUser: vi.fn(),
}));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));
vi.mock('@/lib/stats/revalidateUser', () => ({ expireDeletedUser }));

const { deleteAccountFor } = await import('./deleteAccount');

beforeEach(() => {
  apiFetch.mockReset().mockResolvedValue({ status: 'queued' });
  expireDeletedUser.mockReset();
});

describe('deleteAccountFor', () => {
  it('deletes the viewer’s own account, named by their profile, not the typed text', async () => {
    expect(await deleteAccountFor(viewerWith({}), '  rae ')).toMatchObject({
      ok: true,
    });
    expect(apiFetch).toHaveBeenCalledWith('/me', {
      accessToken: 'token-rae',
      body: { confirm: 'rae' },
      method: 'DELETE',
    });
    expect(expireDeletedUser).toHaveBeenCalledWith('u-rae', ['rae']);
  });

  it.each(['', 'someone-else', 'RAE'])(
    'is a mismatch for %j, without asking the API',
    async (typed) => {
      expect(await deleteAccountFor(viewerWith({}), typed)).toEqual({
        error: 'mismatch',
        ok: false,
      });
      expect(apiFetch).not.toHaveBeenCalled();
    },
  );

  it('a 404 is failed, not a mismatch, and expires nothing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    apiFetch.mockRejectedValue(new ApiError(404));
    expect(await deleteAccountFor(viewerWith({}), 'rae')).toEqual({
      error: 'failed',
      ok: false,
    });
    expect(expireDeletedUser).not.toHaveBeenCalled();
  });

  it('has no profile to check the name against when the account can’t be read', async () => {
    expect(await deleteAccountFor(viewerWith(null), 'rae')).toEqual({
      error: 'no-profile',
      ok: false,
    });
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
