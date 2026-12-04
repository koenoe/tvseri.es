import type { User } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ViewerContext } from '@/auth/viewerContext';

vi.mock('server-only', () => ({}));

const { resolveProfileUser } = vi.hoisted(() => ({
  resolveProfileUser: vi.fn(),
}));
vi.mock('@/lib/profile/user', () => ({ resolveProfileUser }));

const { default: requireProfile } = await import('./requireProfile');

const RAE = {
  id: 'u-rae',
  lastImport: { importId: 'imp-1' },
  username: 'rae',
} as User;

const ctxOf = (user: User | null) =>
  ({
    accessToken: 'token',
    id: 'u-rae',
    user: vi.fn(async () => user),
  }) satisfies ViewerContext;

beforeEach(() => {
  resolveProfileUser.mockReset();
});

describe('requireProfile', () => {
  it('resolves the profile with the viewer’s own account as their loader', async () => {
    const ctx = ctxOf(RAE);
    resolveProfileUser.mockImplementation(async (_name, _id, loadOwn) => ({
      isOwner: true,
      user: { id: (await loadOwn()).id, username: 'rae' },
    }));
    const gate = await requireProfile(ctx, 'rae');
    expect(resolveProfileUser).toHaveBeenCalledWith(
      'rae',
      'u-rae',
      expect.any(Function),
    );
    expect(gate).toMatchObject({ accessToken: 'token', userId: 'u-rae' });
  });

  it('names the owner’s open import, from their account', async () => {
    resolveProfileUser.mockResolvedValue({
      isOwner: true,
      user: { id: 'u-rae', username: 'rae' },
    });
    const gate = await requireProfile(ctxOf(RAE), 'rae');
    expect(gate).toMatchObject({ openImport: 'imp-1' });
  });

  it('reads no account for someone else’s profile', async () => {
    const ctx = ctxOf(RAE);
    resolveProfileUser.mockResolvedValue({
      isOwner: false,
      user: { id: 'u-juno', username: 'juno' },
    });
    const gate = await requireProfile(ctx, 'juno');
    expect(gate).toEqual({
      accessToken: 'token',
      openImport: null,
      userId: 'u-juno',
    });
    expect(ctx.user).not.toHaveBeenCalled();
  });

  it('answers a private 404 for an unknown profile', async () => {
    resolveProfileUser.mockResolvedValue(null);
    const gate = await requireProfile(ctxOf(RAE), 'nobody');
    expect(gate).toBeInstanceOf(Response);
    const res = gate as Response;
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });
});
