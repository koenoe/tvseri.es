import type { AppAttestChallenge } from '@tvseri.es/schemas';

import { attestAppRoute } from '../../_lib/appRoute';
import { mintChallenge } from '../../_lib/integrity';

/**
 * `POST /api/app/attest/challenge`: a one-time challenge for App Attest
 * (an attestation or an assertion), live for 10 minutes. A signed token,
 * so it costs no write: a script asking for thousands stores nothing.
 */
export const POST = attestAppRoute(
  async (): Promise<AppAttestChallenge> => ({
    challenge: await mintChallenge(),
  }),
);
