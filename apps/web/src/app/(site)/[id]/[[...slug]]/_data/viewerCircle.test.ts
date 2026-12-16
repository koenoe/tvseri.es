import { beforeEach, describe, expect, it, vi } from 'vitest';

import { viewerWith } from '@/auth/testing/viewerContext';
import { ApiError } from '@/lib/api/client';

const { apiFetch, getViewer } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  getViewer: vi.fn(),
}));

vi.mock('@/auth/viewer', () => ({ getViewer }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const { getViewerCircle } = await import('./viewerCircle');
const { circleFor } = await import('@/lib/series/viewerCircle');

const VIEWER = { accessToken: 'token-a', id: 'a', role: 'user' };

beforeEach(() => {
  apiFetch.mockReset();
  getViewer.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('getViewerCircle', () => {
  it('a visitor: null, and no read at all', async () => {
    getViewer.mockResolvedValue(null);
    expect(await getViewerCircle(1)).toBeNull();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('the viewer’s circle on the show', async () => {
    getViewer.mockResolvedValue(VIEWER);
    apiFetch.mockResolvedValue({ people: [] });
    expect(await getViewerCircle(2)).toEqual({ people: [] });
    expect(apiFetch).toHaveBeenCalledWith('/me/series/:id/circle', {
      accessToken: 'token-a',
      params: { id: 2 },
    });
  });

  it('a failed read is unavailable, never an empty circle (the hint is not corrected)', async () => {
    getViewer.mockResolvedValue(VIEWER);
    apiFetch.mockRejectedValue(new ApiError(502, 'Bad gateway'));
    expect(await getViewerCircle(3)).toEqual({ unavailable: true });
  });
});

describe('circleFor', () => {
  it('reads the circle with the viewer’s token, and no profile', async () => {
    const ctx = viewerWith({});
    apiFetch.mockResolvedValue({ people: [] });
    expect(await circleFor(ctx, 4)).toEqual({ people: [] });
    expect(apiFetch).toHaveBeenCalledWith('/me/series/:id/circle', {
      accessToken: 'token-rae',
      params: { id: 4 },
    });
    expect(ctx.user).not.toHaveBeenCalled();
  });

  it('is null for a visitor, without a read', async () => {
    expect(await circleFor(null, 5)).toBeNull();
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
