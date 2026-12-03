import { beforeEach, describe, expect, it, vi } from 'vitest';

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

  it('reads `favourite` (the API from its next deploy) as `loves`', async () => {
    getViewer.mockResolvedValue(VIEWER);
    const person = { id: 'b', level: null, sharedCount: 3, username: 'b' };
    apiFetch.mockResolvedValue({
      people: [
        { ...person, state: 'favourite' },
        { ...person, id: 'c', state: 'watching' },
      ],
    });
    expect(await getViewerCircle(4)).toEqual({
      people: [
        { ...person, state: 'loves' },
        { ...person, id: 'c', state: 'watching' },
      ],
    });
  });

  it('a failed read is unavailable, never an empty circle (the hint is not corrected)', async () => {
    getViewer.mockResolvedValue(VIEWER);
    apiFetch.mockRejectedValue(new ApiError(502, 'Bad gateway'));
    expect(await getViewerCircle(3)).toEqual({ unavailable: true });
  });
});
