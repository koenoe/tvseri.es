import { APP_CONFIG_DEFAULTS } from '@tvseri.es/schemas';
import { vi } from 'vitest';

import { appRequest } from './appCall';

/**
 * The attest routes' tests: the server enforces App Attest (they must work
 * without a token all the same), the web holds its secret, and the API's
 * `/app-attest/*` answers as `answer` says
 */
export const ENFORCING = {
  ...APP_CONFIG_DEFAULTS,
  integrity: { mode: 'enforce' as const },
};

export type ApiCall = Readonly<{ body: unknown; path: string }>;

export function useAttestApi(
  answer: (path: string) => Response = () =>
    Response.json({ env: 'production' }),
): ApiCall[] {
  vi.stubEnv(
    'APP_TOKEN_SECRET',
    'test-app-token-secret-of-enough-length-000000',
  );
  vi.stubEnv('API_URL', 'https://api.test');
  vi.stubEnv('API_KEY', 'stub');
  const calls: ApiCall[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL, init?: RequestInit) => {
      const path = new URL(String(url)).pathname;
      calls.push({ body: JSON.parse(String(init?.body ?? 'null')), path });
      return answer(path);
    }),
  );
  return calls;
}

/** An App Attest key id as the app sends it */
export const KEY_ID = `${'k'.repeat(43)}=`;

/** The app's POST, signed out and without an app token, as a new install sends it */
export const attestPost = (path: string, body: unknown) =>
  appRequest(path, {
    body: JSON.stringify(body),
    method: 'POST',
    viewer: null,
  });

/** The first step's challenge, as its route signs it */
export async function askChallenge(): Promise<string> {
  // once the test's own `appConfig` mock stands
  const { POST } = await import('../../attest/challenge/route');
  const res = await POST(attestPost('/attest/challenge', {}), undefined);
  return ((await res.json()) as { challenge: string }).challenge;
}
