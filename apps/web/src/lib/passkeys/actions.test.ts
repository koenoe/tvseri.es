import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getViewer } from '@/auth/viewer';
import { ApiError, apiFetch } from '@/lib/api/client';

import {
  finishPasskeyAdd,
  removePasskey,
  renamePasskey,
  startPasskeyAdd,
} from './actions';

vi.mock('server-only', () => ({}));
vi.mock('@/auth', () => ({ default: vi.fn() }));
vi.mock('@/auth/viewer', () => ({ getViewer: vi.fn() }));
const requestHeaders = vi.hoisted(() => ({ value: new Headers() }));
vi.mock('next/headers', () => ({
  headers: async () => requestHeaders.value,
}));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch: vi.fn(),
}));

const LIST = { canAdd: true, offer: false, passkeys: [] };

const RESPONSE = {
  clientExtensionResults: {},
  id: 'bmV3',
  rawId: 'bmV3',
  response: { attestationObject: 'YXR0', clientDataJSON: 'Y2Rq' },
  type: 'public-key',
};

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';

beforeEach(() => {
  vi.mocked(apiFetch).mockReset().mockResolvedValue(LIST);
  vi.mocked(getViewer).mockResolvedValue({
    accessToken: 'token-rae',
    id: 'u-rae',
    role: 'user',
  });
  requestHeaders.value = new Headers();
});

const sentBody = () => vi.mocked(apiFetch).mock.calls[0]?.[1]?.body;

describe('finishPasskeyAdd', () => {
  it('names the passkey after the device the browser runs on', async () => {
    requestHeaders.value = new Headers({ 'user-agent': IPHONE });
    expect(await finishPasskeyAdd(RESPONSE)).toMatchObject({
      data: LIST,
      ok: true,
    });
    expect(sentBody()).toEqual({ name: 'iPhone', response: RESPONSE });
  });

  it('falls back to “Passkey” when the browser doesn’t say', async () => {
    await finishPasskeyAdd(RESPONSE);
    expect(sentBody()).toEqual({ name: 'Passkey', response: RESPONSE });
  });

  it('is signed out without a session, sending nothing', async () => {
    vi.mocked(getViewer).mockResolvedValue(null);
    expect(await finishPasskeyAdd(RESPONSE)).toEqual({
      error: 'unauthenticated',
      ok: false,
    });
    expect(apiFetch).not.toHaveBeenCalled();
  });
});

it.each([
  ['startPasskeyAdd', () => startPasskeyAdd()],
  ['finishPasskeyAdd', () => finishPasskeyAdd(RESPONSE)],
  ['renamePasskey', () => renamePasskey('bWFj', 'Mac')],
  ['removePasskey', () => removePasskey('bWFj')],
])('%s answers a session the API refused as signed out', async (_, ask) => {
  vi.mocked(apiFetch).mockRejectedValue(new ApiError(401, 'AccountGone'));
  expect(await ask()).toEqual({ error: 'unauthenticated', ok: false });
});

describe('startPasskeyAdd', () => {
  it('is signed out without a session', async () => {
    vi.mocked(getViewer).mockResolvedValue(null);
    expect(await startPasskeyAdd()).toEqual({
      error: 'unauthenticated',
      ok: false,
    });
  });
});

describe('renamePasskey and removePasskey', () => {
  it('act for the session’s viewer', async () => {
    await renamePasskey('bWFj', 'Work Mac');
    await removePasskey('bWFj');
    expect(vi.mocked(apiFetch).mock.calls.map(([, init]) => init)).toEqual([
      expect.objectContaining({
        accessToken: 'token-rae',
        method: 'PATCH',
        params: { id: 'bWFj' },
      }),
      expect.objectContaining({
        accessToken: 'token-rae',
        method: 'DELETE',
        params: { id: 'bWFj' },
      }),
    ]);
  });

  it('refuse an id that isn’t a string, sending nothing', async () => {
    expect(await removePasskey(42 as unknown as string)).toEqual({
      error: 'invalid',
      ok: false,
    });
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
