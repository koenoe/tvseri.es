import 'server-only';

import { type AppAttestToken, AttestedKeySchema } from '@tvseri.es/schemas';
import type { NextRequest } from 'next/server';
import * as v from 'valibot';

import { ApiError, apiFetch } from '@/lib/api/client';

import { APP_TOKEN_CHALLENGE, appError } from './appRoute';
import { isLiveChallenge, mintAppToken } from './integrity';

/** Every refusal of a key: the app drops it and attests a new one */
const refused = () =>
  appError('IntegrityRefused', 401, {
    'WWW-Authenticate': APP_TOKEN_CHALLENGE,
  });

/**
 * `verify` and `refresh`: the app's proof (an attestation or an assertion)
 * over a challenge this server made and is still live, checked by the API
 * against Apple's rules and its kept keys, traded for an app token. The
 * body is checked here, so nothing malformed reaches the API, and again
 * there.
 */
export async function exchangeForToken<
  S extends v.GenericSchema<
    unknown,
    Readonly<{ challenge: string; keyId: string }>
  >,
>(
  req: NextRequest,
  schema: S,
  apiPath: '/app-attest/attestations' | '/app-attest/assertions',
): Promise<AppAttestToken | Response> {
  const body: unknown = await req.json().catch(() => null);
  const parsed = v.safeParse(schema, body);
  if (!parsed.success) {
    return appError('InvalidRequest', 400);
  }
  if (!(await isLiveChallenge(parsed.output.challenge))) {
    return refused();
  }
  try {
    const { env } = await apiFetch(apiPath, {
      body: parsed.output,
      method: 'POST',
      schema: AttestedKeySchema,
    });
    return await mintAppToken(parsed.output.keyId, env);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return refused();
    }
    throw error;
  }
}
