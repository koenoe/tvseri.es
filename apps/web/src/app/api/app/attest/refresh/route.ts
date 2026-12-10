import {
  AppAttestRefreshInputSchema,
  type AppAttestToken,
} from '@tvseri.es/schemas';

import { attestAppRoute } from '../../_lib/appRoute';
import { exchangeForToken } from '../../_lib/attestExchange';

/**
 * `POST /api/app/attest/refresh`: a new app token for an attested key, for
 * an assertion over a fresh challenge. Its counter must pass the last one
 * the server saw, so a copied assertion never buys a second token.
 */
export const POST = attestAppRoute(
  (req): Promise<AppAttestToken | Response> =>
    exchangeForToken(
      req,
      AppAttestRefreshInputSchema,
      '/app-attest/assertions',
    ),
);
