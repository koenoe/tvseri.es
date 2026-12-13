import { describe, expect, it } from 'vitest';

import { AppleRefused, AppleUnavailable } from './errors';
import { createAppleCodeExchange } from './exchange';

const b64 = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const idToken = (sub: string) => `${b64({ alg: 'RS256' })}.${b64({ sub })}.sig`;

/** Apple's token endpoint answering `status` with `body`, recording the form */
const apple = (status: number, body: unknown) => {
  const forms: Record<string, string>[] = [];
  const fetcher = (async (_url: string, init?: RequestInit) => {
    forms.push(Object.fromEntries(new URLSearchParams(String(init?.body))));
    return Response.json(body, { status });
  }) as typeof fetch;
  return {
    exchange: createAppleCodeExchange((id) => `secret-for-${id}`, fetcher),
    forms,
  };
};

describe('createAppleCodeExchange', () => {
  it('trades the code with the client’s own secret, and reads whose it is', async () => {
    const { exchange, forms } = apple(200, {
      id_token: idToken('001.sub'),
      refresh_token: 'r1',
    });

    const grant = await exchange({
      clientId: 'es.tvseri.web',
      code: 'c1',
      redirectUri: 'https://auth.example.com/apple/callback',
    });

    expect(grant).toEqual({ refreshToken: 'r1', sub: '001.sub' });
    expect(forms).toEqual([
      {
        client_id: 'es.tvseri.web',
        client_secret: 'secret-for-es.tvseri.web',
        code: 'c1',
        grant_type: 'authorization_code',
        redirect_uri: 'https://auth.example.com/apple/callback',
      },
    ]);
  });

  it('sends no redirect URI for the app’s native code', async () => {
    const { exchange, forms } = apple(200, {
      id_token: idToken('s'),
      refresh_token: 'r',
    });
    await exchange({ clientId: 'es.tvseri.app', code: 'c' });
    expect(forms[0]).not.toHaveProperty('redirect_uri');
  });

  it.each([
    ['a used or expired code', 400, { error: 'invalid_grant' }, AppleRefused],
    [
      'our client secret refused',
      400,
      { error: 'invalid_client' },
      AppleUnavailable,
    ],
    ['Apple down', 503, {}, AppleUnavailable],
    [
      'an answer without a refresh token',
      200,
      { id_token: idToken('s') },
      AppleUnavailable,
    ],
  ])('maps %s', async (_, status, body, kind) => {
    const { exchange } = apple(status, body);
    await expect(exchange({ clientId: 'x', code: 'c' })).rejects.toThrow(kind);
  });
});
