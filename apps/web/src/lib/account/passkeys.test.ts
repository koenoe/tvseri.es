import { beforeEach, describe, expect, it, vi } from 'vitest';
import { viewerWith } from '@/auth/testing/viewerContext';
import { ApiError } from '@/lib/api/client';

vi.mock('server-only', () => ({}));

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const {
  finishPasskeyAddFor,
  passkeyOfferFor,
  readPasskeysFor,
  removePasskeyFor,
  renamePasskeyFor,
  startPasskeyAddFor,
} = await import('./passkeys');

const LIST = {
  canAdd: true,
  offer: false,
  passkeys: [
    {
      createdAt: '2026-11-03T09:00:00.000Z',
      id: 'bWFj',
      lastUsedAt: null,
      name: 'Mac',
    },
  ],
};

const OPTIONS = {
  challenge: 'Y2hhbGxlbmdl',
  pubKeyCredParams: [{ alg: -7, type: 'public-key' }],
  rp: { id: 'localhost', name: 'tvseri.es' },
  timeout: 300000,
  user: { displayName: 'rae', id: 'dS1yYWU', name: 'rae@example.com' },
};

const RESPONSE = {
  clientExtensionResults: {},
  id: 'bmV3',
  rawId: 'bmV3',
  response: { attestationObject: 'YXR0', clientDataJSON: 'Y2Rq' },
  type: 'public-key',
};

beforeEach(() => {
  apiFetch.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('readPasskeysFor', () => {
  it('reads the list with the viewer’s token alone', async () => {
    apiFetch.mockResolvedValue(LIST);
    expect(await readPasskeysFor(viewerWith({}))).toEqual(LIST);
    expect(apiFetch).toHaveBeenCalledWith('/me/passkeys', {
      accessToken: 'token-rae',
      schema: expect.anything(),
    });
  });
});

describe('startPasskeyAddFor', () => {
  it('answers the creation options the browser takes', async () => {
    apiFetch.mockResolvedValue(OPTIONS);
    expect(await startPasskeyAddFor(viewerWith({}))).toMatchObject({
      data: OPTIONS,
      ok: true,
    });
    expect(apiFetch).toHaveBeenCalledWith('/me/passkeys/options', {
      accessToken: 'token-rae',
      method: 'POST',
      schema: expect.anything(),
    });
  });

  it('is `limit` when the account has its ten', async () => {
    apiFetch.mockRejectedValue(new ApiError(409, 'PasskeyLimit'));
    expect(await startPasskeyAddFor(viewerWith({}))).toEqual({
      error: 'limit',
      ok: false,
    });
  });

  it('is `reauth-required` when the sign-in isn’t recent enough', async () => {
    apiFetch.mockRejectedValue(new ApiError(403, 'ReauthRequired'));
    expect(await startPasskeyAddFor(viewerWith({}))).toEqual({
      error: 'reauth-required',
      ok: false,
    });
  });
});

describe('finishPasskeyAddFor', () => {
  it('sends the browser’s answer with the name it starts with', async () => {
    apiFetch.mockResolvedValue(LIST);
    expect(
      await finishPasskeyAddFor(viewerWith({}), {
        name: 'iPhone',
        response: RESPONSE,
      }),
    ).toMatchObject({ data: LIST, ok: true });
    expect(apiFetch).toHaveBeenCalledWith('/me/passkeys', {
      accessToken: 'token-rae',
      body: { name: 'iPhone', response: RESPONSE },
      method: 'POST',
      schema: expect.anything(),
    });
  });

  it('refuses an answer that isn’t a registration, sending nothing', async () => {
    expect(
      await finishPasskeyAddFor(viewerWith({}), { response: { id: 1 } }),
    ).toEqual({ error: 'invalid', ok: false });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it.each([
    [400, 'PasskeyNotVerified', 'not-verified'],
    [409, 'PasskeyAlreadyAdded', 'already-added'],
    [409, 'PasskeyLimit', 'limit'],
    [403, 'ReauthRequired', 'reauth-required'],
    [401, undefined, 'unauthenticated'],
    [500, undefined, 'failed'],
  ] as const)('maps the API’s %i %s to `%s`', async (status, code, error) => {
    apiFetch.mockRejectedValue(new ApiError(status, code));
    expect(
      await finishPasskeyAddFor(viewerWith({}), { response: RESPONSE }),
    ).toEqual({ error, ok: false });
  });
});

describe('renamePasskeyFor', () => {
  it('saves the trimmed name at the passkey’s own path', async () => {
    apiFetch.mockResolvedValue(LIST);
    expect(
      await renamePasskeyFor(viewerWith({}), 'a/b', '  Work Mac '),
    ).toMatchObject({ data: LIST, ok: true });
    expect(apiFetch).toHaveBeenCalledWith('/me/passkeys/:id', {
      accessToken: 'token-rae',
      body: { name: 'Work Mac' },
      method: 'PATCH',
      params: { id: 'a/b' },
      schema: expect.anything(),
    });
  });

  it.each([
    ['an empty name', ' '],
    ['a name over 50 characters', 'x'.repeat(51)],
  ])('refuses %s, sending nothing', async (_, name) => {
    expect(await renamePasskeyFor(viewerWith({}), 'bWFj', name)).toEqual({
      error: 'invalid',
      ok: false,
    });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('is `not-found` for a passkey that is gone', async () => {
    apiFetch.mockRejectedValue(new ApiError(404, 'PasskeyNotFound'));
    expect(await renamePasskeyFor(viewerWith({}), 'bWFj', 'Mac')).toEqual({
      error: 'not-found',
      ok: false,
    });
  });
});

describe('removePasskeyFor', () => {
  it('removes it at its own path and answers the list', async () => {
    apiFetch.mockResolvedValue(LIST);
    expect(await removePasskeyFor(viewerWith({}), 'bWFj')).toMatchObject({
      data: LIST,
      ok: true,
    });
    expect(apiFetch).toHaveBeenCalledWith('/me/passkeys/:id', {
      accessToken: 'token-rae',
      method: 'DELETE',
      params: { id: 'bWFj' },
      schema: expect.anything(),
    });
  });
});

describe('passkeyOfferFor', () => {
  const HOUR = 60 * 60 * 1000;
  const hoursAgo = (hours: number) =>
    new Date(Date.now() - hours * HOUR).toISOString();

  it('asks the API only for an account made in the last day', async () => {
    expect(await passkeyOfferFor(viewerWith({}), hoursAgo(25))).toBe(false);
    expect(await passkeyOfferFor(viewerWith({}), undefined)).toBe(false);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('is the API’s offer for a new account', async () => {
    apiFetch.mockResolvedValue({ ...LIST, offer: true, passkeys: [] });
    expect(await passkeyOfferFor(viewerWith({}), hoursAgo(2))).toBe(true);
    apiFetch.mockResolvedValue(LIST);
    expect(await passkeyOfferFor(viewerWith({}), hoursAgo(2))).toBe(false);
  });

  it('is no offer, quietly, when the list can’t be read', async () => {
    apiFetch.mockRejectedValue(new ApiError(503));
    expect(await passkeyOfferFor(viewerWith({}), hoursAgo(2))).toBe(false);
  });
});
