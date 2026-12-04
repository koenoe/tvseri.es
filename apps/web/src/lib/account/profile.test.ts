import { beforeEach, describe, expect, it, vi } from 'vitest';
import { viewerWith } from '@/auth/testing/viewerContext';
import { ApiError } from '@/lib/api/client';

vi.mock('server-only', () => ({}));

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const { updateProfileFor } = await import('./profile');

const RAE = { name: 'Rae Fox', username: 'rae' };
const expireUser = vi.fn();

beforeEach(() => {
  apiFetch.mockReset().mockResolvedValue({});
  expireUser.mockReset();
});

describe('updateProfileFor', () => {
  it('sends only the changed field, with the viewer’s token', async () => {
    const result = await updateProfileFor(
      viewerWith(RAE),
      { name: 'Rae F', username: 'rae' },
      expireUser,
    );
    expect(result).toMatchObject({
      data: { name: 'Rae F', renamed: false, saved: true, username: 'rae' },
      ok: true,
    });
    expect(apiFetch).toHaveBeenCalledWith('/me', {
      accessToken: 'token-rae',
      body: { name: 'Rae F' },
      method: 'PUT',
    });
    expect(expireUser).not.toHaveBeenCalled();
  });

  it('expires the old and the new username’s pages on a rename', async () => {
    const result = await updateProfileFor(
      viewerWith(RAE),
      { name: 'Rae Fox', username: 'rae-fox' },
      expireUser,
    );
    expect(result).toMatchObject({ data: { renamed: true }, ok: true });
    expect(expireUser).toHaveBeenCalledWith('u-rae', ['rae', 'rae-fox']);
  });

  it('saves nothing when nothing changed', async () => {
    const result = await updateProfileFor(viewerWith(RAE), RAE, expireUser);
    expect(result).toMatchObject({ data: { saved: false }, ok: true });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('applies the username rule only to a username that changes', async () => {
    const legacy = viewerWith({ name: 'Rae Fox', username: 'Old_Name' });
    const kept = await updateProfileFor(
      legacy,
      { name: 'Rae F', username: 'Old_Name' },
      expireUser,
    );
    expect(kept.ok).toBe(true);
    const changed = await updateProfileFor(
      legacy,
      { name: 'Rae Fox', username: 'admin' },
      expireUser,
    );
    expect(changed).toEqual({ error: 'invalid', ok: false });
  });

  it('is taken on the API’s 409, and expires nothing', async () => {
    apiFetch.mockRejectedValue(new ApiError(409, 'UsernameAlreadyTaken'));
    const result = await updateProfileFor(
      viewerWith(RAE),
      { name: 'Rae Fox', username: 'juno' },
      expireUser,
    );
    expect(result).toEqual({ error: 'taken', ok: false });
    expect(expireUser).not.toHaveBeenCalled();
  });

  it('has no profile to compare against when the account can’t be read', async () => {
    const result = await updateProfileFor(viewerWith(null), RAE, expireUser);
    expect(result).toEqual({ error: 'no-profile', ok: false });
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
