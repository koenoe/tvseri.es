import {
  type AppAttestToken,
  AppAttestVerifyInputSchema,
} from '@tvseri.es/schemas';

import { attestAppRoute } from '../../_lib/appRoute';
import { exchangeForToken } from '../../_lib/attestExchange';

/**
 * `POST /api/app/attest/verify`: a new install's key, attested by Apple
 * over SHA-256 of a challenge from `/attest/challenge`, for its first app
 * token. Once per install (a reinstall, or a key the server refused, makes
 * a new key).
 */
export const POST = attestAppRoute(
  (req): Promise<AppAttestToken | Response> =>
    exchangeForToken(
      req,
      AppAttestVerifyInputSchema,
      '/app-attest/attestations',
    ),
);
