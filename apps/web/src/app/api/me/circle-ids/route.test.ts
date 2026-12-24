import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';

const getViewer = vi.fn();
vi.mock('@/auth/viewer', () => ({ getViewer }));

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const { GET } = await import('./route');

const call = () =>
  GET(new NextRequest('http://localhost/api/me/circle-ids'), undefined);

const VIEWER = { accessToken: 'token-a', id: 'a', role: 'user' };

beforeEach(() => {
  getViewer.mockReset();
  apiFetch.mockReset();
});

describe('GET /api/me/circle-ids', () => {
  it('is 401 signed out, and never stored', async () => {
    getViewer.mockResolvedValue(null);
    const response = await call();
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('answers with the shows the viewer’s circle has, never stored in the browser', async () => {
    getViewer.mockResolvedValue(VIEWER);
    apiFetch.mockResolvedValue({ ids: [1, 2] });
    const response = await call();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ ids: [1, 2] });
    expect(apiFetch).toHaveBeenCalledWith('/me/circle-ids', {
      accessToken: 'token-a',
    });
  });

  it('is 401 when the API refuses the token, 502 on other failures', async () => {
    getViewer.mockResolvedValue(VIEWER);
    apiFetch.mockRejectedValueOnce(new ApiError(401));
    expect((await call()).status).toBe(401);
    apiFetch.mockRejectedValueOnce(new ApiError(500));
    expect((await call()).status).toBe(502);
  });
});
