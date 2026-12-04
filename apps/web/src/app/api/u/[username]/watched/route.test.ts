import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from './route';

const getViewer = vi.fn();
const resolveProfileUser = vi.fn();
const loadHistoryPage = vi.fn();

vi.mock('@/auth/viewer', () => ({
  getViewer: (...args: unknown[]) => getViewer(...args),
}));
vi.mock('@/lib/profile/user', () => ({
  resolveProfileUser: (...args: unknown[]) => resolveProfileUser(...args),
}));
const auth = vi.fn();
vi.mock('@/auth', () => ({
  default: (...args: unknown[]) => auth(...args),
}));
const loadNewerMonth = vi.fn();
vi.mock('@/lib/profile/pages', () => ({
  loadHistoryPage: (...args: unknown[]) => loadHistoryPage(...args),
}));
const loadHistoryTimeZone = vi.fn();
vi.mock('@/lib/profile/history', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/profile/history')>()),
  loadHistoryTimeZone: (...args: unknown[]) => loadHistoryTimeZone(...args),
  loadNewerMonth: (...args: unknown[]) => loadNewerMonth(...args),
}));

const PAGE = { items: [], nextCursor: 'next' };
const get = (query: string) =>
  GET(new NextRequest(`http://localhost/api/u/juno/watched${query}`), {
    params: Promise.resolve({ username: 'juno' }),
  });

beforeEach(() => {
  getViewer.mockResolvedValue({ accessToken: 'token', id: 'v1', role: 'user' });
  resolveProfileUser.mockResolvedValue({
    isOwner: false,
    user: { id: 'u1', username: 'juno' },
  });
  loadHistoryPage.mockReset().mockResolvedValue(PAGE);
  loadHistoryTimeZone.mockReset().mockResolvedValue('UTC');
  loadNewerMonth
    .mockReset()
    .mockResolvedValue({ items: [], nextCursor: null, prevCursor: '2024-05' });
});

describe('/api/u/:username/watched: the History diary pages', () => {
  it('a jumped list (`month`) reads everything up to the end of that month, on every page', async () => {
    const response = await get('?month=2024-03&cursor=c2');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(loadHistoryPage).toHaveBeenCalledWith({
      accessToken: 'token',
      cursor: 'c2',
      endDate: '2024-03-31T23:59:59.999Z',
      limit: 100,
      openImport: null,
      startDate: '2000-01-01T00:00:00.000Z',
      userId: 'u1',
    });
  });

  it('ends a jump at the month’s end in the owner’s zone', async () => {
    loadHistoryTimeZone.mockResolvedValue('Europe/London');
    await get('?month=2025-04');
    expect(loadHistoryTimeZone).toHaveBeenCalledWith('u1');
    expect(loadHistoryPage).toHaveBeenCalledWith(
      expect.objectContaining({ endDate: '2025-04-30T22:59:59.999Z' }),
    );
  });

  it('"Newer" (`within`) reads that whole month, the month above as prevCursor, over `month`', async () => {
    const response = await get('?month=2024-03&within=2024-04');
    expect(await response.json()).toEqual({
      items: [],
      nextCursor: null,
      prevCursor: '2024-05',
    });
    expect(loadNewerMonth).toHaveBeenCalledWith(
      { accessToken: 'token', openImport: null, userId: 'u1' },
      '2024-04',
      undefined,
    );
    expect(loadHistoryPage).not.toHaveBeenCalled();
  });

  it('without either it pages the whole history', async () => {
    await get('?cursor=c3');
    expect(loadHistoryPage).toHaveBeenCalledWith({
      accessToken: 'token',
      cursor: 'c3',
      limit: 100,
      openImport: null,
      userId: 'u1',
    });
    expect(loadHistoryPage.mock.calls[0]?.[0]).not.toHaveProperty('startDate');
  });

  it('refuses a malformed month without reading', async () => {
    for (const query of [
      '?month=2024-13',
      '?within=March',
      '?month=1999-12',
      '?month=2024-03&within=2024-4',
      '?from=netflix',
      '?from=',
    ]) {
      const response = await get(query);
      expect(response.status).toBe(400);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
    }
    expect(loadHistoryPage).not.toHaveBeenCalled();
    expect(loadNewerMonth).not.toHaveBeenCalled();
  });
});

describe('/api/u/:username/watched?from=: one source’s pages (Came from)', () => {
  it('passes the source to every read, a jump’s and Newer’s too', async () => {
    await get('?from=plex&cursor=c2');
    expect(loadHistoryPage).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: 'c2', from: 'plex' }),
    );
    await get('?from=plex&month=2024-03&within=2024-04');
    expect(loadNewerMonth).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1' }),
      '2024-04',
      'plex',
    );
  });
});

describe('/api/u/:username/watched: the owner’s last import', () => {
  it('names the owner’s open last import, so its rows’ tags link there', async () => {
    const importId = '7f9c2c1e-5b8a-4d3e-9f10-2a6b8c4d5e6f';
    resolveProfileUser.mockImplementation(
      async (_name: string, _viewer: string, own: () => Promise<unknown>) => {
        await own();
        return { isOwner: true, user: { id: 'v1', username: 'juno' } };
      },
    );
    auth.mockResolvedValue({
      user: { lastImport: { createdAt: 1, importId, written: 3 } },
    });
    await get('');
    expect(auth).toHaveBeenCalledTimes(1);
    expect(loadHistoryPage).toHaveBeenCalledWith(
      expect.objectContaining({ openImport: importId, userId: 'v1' }),
    );
  });

  it('an import being undone links nowhere', async () => {
    resolveProfileUser.mockResolvedValue({
      isOwner: true,
      user: { id: 'v1', username: 'juno' },
    });
    auth.mockResolvedValue({
      user: {
        lastImport: {
          createdAt: 1,
          importId: 'x',
          undoRequestedAt: 2,
          written: 3,
        },
      },
    });
    await get('');
    expect(loadHistoryPage).toHaveBeenCalledWith(
      expect.objectContaining({ openImport: null }),
    );
  });
});
