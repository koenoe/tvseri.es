import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';

vi.mock('server-only', () => ({}));

const { failed, privateJson } = await import('./answers');

const PRIVATE = 'private, no-store';

describe('privateJson', () => {
  it('answers JSON only this viewer’s browser keeps', async () => {
    const res = privateJson({ ok: true }, 201);
    expect(res.status).toBe(201);
    expect(res.headers.get('cache-control')).toBe(PRIVATE);
    expect(await res.json()).toEqual({ ok: true });
  });
});

describe('failed', () => {
  it.each([
    [new ApiError(401, 'AccountGone'), 401, 'AccountGone'],
    [new ApiError(401), 401, 'Unauthorized'],
    [new ApiError(503), 502, 'Failed'],
    [new ApiError(0, 'ApiTimeout'), 502, 'Failed'],
    [new Error('bug'), 502, 'Failed'],
  ])('maps %s to a private %i %s', async (error, status, code) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = failed(error);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: code });
    expect(res.headers.get('cache-control')).toBe(PRIVATE);
  });
});
