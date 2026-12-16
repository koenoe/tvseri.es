import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';

const getViewer = vi.fn();
const apiFetch = vi.fn();
const refresh = vi.fn();
const revalidatePath = vi.fn();

vi.mock('@/auth/viewer', () => ({ getViewer: () => getViewer() }));
vi.mock('next/cache', () => ({
  refresh: () => refresh(),
  revalidatePath: (...args: unknown[]) => revalidatePath(...args),
}));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch: (...args: unknown[]) => apiFetch(...args),
}));

import {
  createPlexUrl,
  disconnectConnection,
  disconnectPlex,
  keepInServices,
  revealPlexUrl,
  syncConnection,
  updatePlex,
} from './actions';

const VIEWER = { accessToken: 'session-token', id: 'U1', role: 'user' };

beforeEach(() => {
  getViewer.mockReset();
  apiFetch.mockReset();
  refresh.mockReset();
  revalidatePath.mockReset();
  getViewer.mockResolvedValue(VIEWER);
  apiFetch.mockResolvedValue({ message: 'OK' });
});

describe('signed out', () => {
  it.each([
    ['createPlexUrl', () => createPlexUrl()],
    ['updatePlex', () => updatePlex({ paused: true })],
    ['disconnectPlex', () => disconnectPlex()],
    ['revealPlexUrl', () => revealPlexUrl()],
    ['disconnectConnection', () => disconnectConnection('netflix')],
    ['syncConnection', () => syncConnection('netflix')],
  ])('%s says unauthenticated and never calls the API', async (_n, run) => {
    getViewer.mockResolvedValue(null);
    expect(await run()).toEqual({ error: 'unauthenticated', ok: false });
    expect(apiFetch).not.toHaveBeenCalled();
  });
});

describe('destructive actions act only on the signed-in viewer', () => {
  it('New URL posts with the session token and nothing else', async () => {
    await createPlexUrl();
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(apiFetch).toHaveBeenCalledWith('/webhook/type/:type', {
      accessToken: 'session-token',
      method: 'POST',
      params: { type: 'plex' },
    });
  });

  it('Disconnect deletes with the session token and nothing else', async () => {
    await disconnectPlex();
    expect(apiFetch).toHaveBeenCalledWith('/webhook/type/:type', {
      accessToken: 'session-token',
      method: 'DELETE',
      params: { type: 'plex' },
    });
  });

  it('takes no arguments from the caller', () => {
    expect(createPlexUrl.length).toBe(0);
    expect(disconnectPlex.length).toBe(0);
  });
});

describe('updatePlex', () => {
  it('sends only the validated fields with the session token', async () => {
    const result = await updatePlex({ onlyAccountId: null, paused: false });
    expect(result.ok).toBe(true);
    expect(apiFetch).toHaveBeenCalledWith('/webhook/type/:type', {
      accessToken: 'session-token',
      body: { onlyAccountId: null, paused: false },
      method: 'PATCH',
      params: { type: 'plex' },
    });
  });

  it.each([{}, { paused: 'yes' }, { paused: true, userId: 'U2' }, null])(
    'rejects %j without calling the API',
    async (input) => {
      expect(await updatePlex(input)).toEqual({ error: 'invalid', ok: false });
      expect(apiFetch).not.toHaveBeenCalled();
    },
  );

  it('maps the API errors without leaking their text', async () => {
    apiFetch.mockRejectedValueOnce(new ApiError(400, 'secret detail'));
    expect(await updatePlex({ onlyAccountId: 9 })).toEqual({
      error: 'invalid',
      ok: false,
    });
    apiFetch.mockRejectedValueOnce(new ApiError(404));
    expect(await updatePlex({ paused: true })).toEqual({
      error: 'not-found',
      ok: false,
    });
    apiFetch.mockRejectedValueOnce(new ApiError(500));
    expect(await updatePlex({ paused: true })).toEqual({
      error: 'failed',
      ok: false,
    });
  });

  it('refreshes the settings holes after a write', async () => {
    await updatePlex({ paused: true });
    expect(refresh).toHaveBeenCalled();
  });
});

describe('revealPlexUrl', () => {
  it('reads the token with the session token and returns the full URL', async () => {
    vi.stubEnv('SITE_URL', 'https://www.example.com');
    vi.stubEnv('NODE_ENV', 'production');
    apiFetch.mockResolvedValue({ token: 'a1b2c3d4e5f6a1b2c3d4e5f6' });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await revealPlexUrl()).toMatchObject({
      data: {
        url: 'https://www.example.com/api/webhooks/scrobble/plex?token=a1b2c3d4e5f6a1b2c3d4e5f6',
      },
      ok: true,
    });
    expect(apiFetch).toHaveBeenCalledWith('/webhook/type/:type', {
      accessToken: 'session-token',
      params: { type: 'plex' },
    });
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
    vi.unstubAllEnvs();
  });

  it('says not-found when no URL was created', async () => {
    apiFetch.mockResolvedValue({ token: null });
    expect(await revealPlexUrl()).toEqual({ error: 'not-found', ok: false });
  });

  it('never revalidates (a read)', async () => {
    apiFetch.mockResolvedValue({ token: 'a1b2c3d4e5f6a1b2c3d4e5f6' });
    await revealPlexUrl();
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('a service’s actions', () => {
  it.each([
    ['disconnectConnection', () => disconnectConnection('hulu')],
    ['syncConnection', () => syncConnection('hulu')],
  ])(
    '%s refuses a service it can’t connect without calling the API',
    async (_n, run) => {
      expect(await run()).toEqual({ error: 'invalid', ok: false });
      expect(apiFetch).not.toHaveBeenCalled();
    },
  );
});

describe('disconnectConnection', () => {
  it('deletes with the session token, then refreshes the card', async () => {
    expect((await disconnectConnection('netflix')).ok).toBe(true);
    expect(apiFetch).toHaveBeenCalledWith('/me/connections/:service', {
      accessToken: 'session-token',
      method: 'DELETE',
      params: { service: 'netflix' },
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('with "Also remove", takes it out of Your services and re-renders Settings, saying where it was', async () => {
    apiFetch.mockResolvedValue({ removedAt: 2 });
    expect(await disconnectConnection('netflix', true)).toMatchObject({
      data: { removedAt: 2 },
      ok: true,
    });
    expect(apiFetch).toHaveBeenCalledWith('/me/connections/:service', {
      accessToken: 'session-token',
      method: 'DELETE',
      params: { service: 'netflix' },
      query: { remove: 'services' },
      schema: expect.anything(),
    });
    expect(revalidatePath).toHaveBeenCalledWith('/settings', 'layout');
  });

  it('keeps the card as it is when the API refuses', async () => {
    apiFetch.mockRejectedValue(new ApiError(500));
    expect(await disconnectConnection('netflix')).toMatchObject({
      error: 'failed',
      ok: false,
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('syncConnection', () => {
  const ADMIN = { ...VIEWER, role: 'admin' };

  it('sends the first sync’s How far back, and refuses one that isn’t', async () => {
    apiFetch.mockResolvedValue({ state: 'queued' });
    expect(
      await syncConnection('netflix', { since: 1_786_000_000_000 }),
    ).toMatchObject({ ok: true });
    expect(apiFetch).toHaveBeenCalledWith('/me/connections/:service/sync', {
      accessToken: 'session-token',
      body: { since: 1_786_000_000_000 },
      method: 'POST',
      params: { service: 'netflix' },
    });
    apiFetch.mockClear();
    expect(await syncConnection('netflix', { since: 'soon' })).toEqual({
      error: 'invalid',
      ok: false,
    });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('queues a sync for an admin with the session token, then refreshes', async () => {
    getViewer.mockResolvedValue(ADMIN);
    apiFetch.mockResolvedValue({ state: 'queued' });
    expect(await syncConnection('netflix')).toMatchObject({ ok: true });
    expect(apiFetch).toHaveBeenCalledWith('/me/connections/:service/sync', {
      accessToken: 'session-token',
      method: 'POST',
      params: { service: 'netflix' },
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('passes the API’s refusal (after the first sync, not an admin) on as invalid', async () => {
    apiFetch.mockRejectedValue(new ApiError(403, 'Forbidden'));
    expect(await syncConnection('netflix')).toEqual({
      error: 'invalid',
      ok: false,
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('treats a sync already running as done: the card shows it', async () => {
    getViewer.mockResolvedValue(ADMIN);
    apiFetch.mockRejectedValue(new ApiError(409, 'Conflict'));
    expect(await syncConnection('netflix')).toMatchObject({ ok: true });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('says Netflix isn’t connected on a 404', async () => {
    getViewer.mockResolvedValue(ADMIN);
    apiFetch.mockRejectedValue(new ApiError(404, 'Not found'));
    expect(await syncConnection('netflix')).toEqual({
      error: 'not-found',
      ok: false,
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('keepInServices: Undo of "Also remove"', () => {
  const user = (names: ReadonlyArray<[number, string]>) => ({
    createdAt: '2025-01-01T00:00:00.000Z',
    id: 'U1',
    role: 'user',
    username: 'rae',
    version: 1,
    watchProviders: names.map(([id, name]) => ({
      id,
      logo: '',
      logoPath: '',
      name,
    })),
  });
  /** The ids saved: the API names each service itself */
  const saved = () =>
    (
      apiFetch.mock.calls.find(([path]) => path === '/me/watch-providers')?.[1]
        ?.body as { watchProviders: Array<{ id: number }> } | undefined
    )?.watchProviders;

  it('puts the service back in its place', async () => {
    apiFetch.mockResolvedValueOnce(
      user([
        [103, 'Channel 4'],
        [41, 'ITVX'],
      ]),
    );
    apiFetch.mockResolvedValueOnce(user([]));
    expect((await keepInServices('netflix', 1)).ok).toBe(true);
    expect(saved()).toEqual([{ id: 103 }, { id: 8 }, { id: 41 }]);
  });

  it('puts it at the end when the list got shorter, and never twice', async () => {
    apiFetch.mockResolvedValueOnce(user([[103, 'Channel 4']]));
    apiFetch.mockResolvedValueOnce(user([]));
    await keepInServices('netflix', 5);
    expect(saved()).toEqual([{ id: 103 }, { id: 8 }]);

    apiFetch.mockReset();
    apiFetch.mockResolvedValueOnce(user([[8, 'Netflix']]));
    expect((await keepInServices('netflix', 0)).ok).toBe(true);
    expect(saved()).toBeUndefined();
  });

  it('puts Netflix back beside the plan with ads: two picks', async () => {
    apiFetch.mockResolvedValueOnce(
      user([
        [1796, 'Netflix Standard with Ads'],
        [103, 'Channel 4'],
      ]),
    );
    apiFetch.mockResolvedValueOnce(user([]));
    expect((await keepInServices('netflix', 0)).ok).toBe(true);
    expect(saved()).toEqual([
      'Netflix',
      'Netflix Standard with Ads',
      'Channel 4',
    ]);
  });

  it('refuses a service it can’t connect, or a place that isn’t one', async () => {
    expect(await keepInServices('hulu', 0)).toEqual({
      error: 'invalid',
      ok: false,
    });
    expect(await keepInServices('netflix', -1)).toEqual({
      error: 'invalid',
      ok: false,
    });
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
