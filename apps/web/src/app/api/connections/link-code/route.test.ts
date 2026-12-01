import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DELETE, POST } from './route';

const getViewer = vi.fn();
const apiFetch = vi.fn();

vi.mock('@/auth/viewer', () => ({
  getViewer: (...args: unknown[]) => getViewer(...args),
}));
vi.mock('@/lib/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetch(...args),
}));

const cancel = (body: unknown) =>
  DELETE(
    new NextRequest('http://localhost/api/connections/link-code', {
      body: body === undefined ? undefined : JSON.stringify(body),
      method: 'DELETE',
    }),
    { params: Promise.resolve({}) },
  );

beforeEach(() => {
  getViewer.mockResolvedValue({ accessToken: 'token', id: 'v1', role: 'user' });
  apiFetch.mockReset().mockResolvedValue(null);
});

describe('DELETE /api/connections/link-code', () => {
  it('cancels only the code the card holds', async () => {
    const response = await cancel({ code: '4829' });
    expect(response.status).toBe(204);
    expect(apiFetch).toHaveBeenCalledWith('/me/connections/link-code', {
      accessToken: 'token',
      body: { code: '4829' },
      method: 'DELETE',
    });
  });

  it('refuses a cancel without a code, asking the API nothing', async () => {
    for (const body of [undefined, {}, { code: '12a4' }]) {
      expect((await cancel(body)).status, JSON.stringify(body)).toBe(400);
    }
    expect(apiFetch).not.toHaveBeenCalled();
  });
});

const mint = (body: unknown) =>
  POST(
    new NextRequest('http://localhost/api/connections/link-code', {
      body: JSON.stringify(body),
      method: 'POST',
    }),
    { params: Promise.resolve({}) },
  );

describe('POST /api/connections/link-code', () => {
  beforeEach(() => {
    apiFetch.mockResolvedValue({ code: '4829', expiresAt: 1 });
  });

  it('mints a code for the service', async () => {
    expect((await mint({ service: 'netflix' })).status).toBe(200);
    expect(apiFetch).toHaveBeenCalledWith(
      '/me/connections/link-code',
      expect.objectContaining({ body: { service: 'netflix' } }),
    );
  });

  // A manual-sync service's Sync now: the code's link runs the sync
  it('passes on the sync a Sync now’s code asks for', async () => {
    await mint({ service: 'disney', sync: { since: null } });
    expect(apiFetch).toHaveBeenCalledWith(
      '/me/connections/link-code',
      expect.objectContaining({
        body: { service: 'disney', sync: { since: null } },
      }),
    );
  });
});
