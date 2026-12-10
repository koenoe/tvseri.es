import { vValidator } from '@hono/valibot-validator';
import { IOS_APP_ID } from '@tvseri.es/constants';
import {
  AppAttestRefreshInputSchema,
  AppAttestVerifyInputSchema,
} from '@tvseri.es/schemas';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';

import {
  AttestationRefused,
  verifyAssertion,
  verifyAttestation,
} from '@/lib/appAttest/verify';
import {
  advanceCounter,
  readKey,
  saveKey,
  spendChallenge,
} from '@/lib/db/appAttest';
import { PRIVATE_NO_STORE } from '@/utils/cacheHeader';

/**
 * App Attest for the iOS app, called by the web's `/api/app/attest/*` once
 * it has checked that the challenge is its own and still live. Apple's
 * checks run first and the challenge is spent only after them, so nothing
 * is written for a request that isn't a genuine device's. Every refusal is
 * the same 401: the app drops the key and attests a new one.
 */

const app = new Hono();

const refused = () => new HTTPException(401, { message: 'AttestationRefused' });

/** Apple's refusal as ours; anything else (DynamoDB down) stays an error */
const asRefusal = (error: unknown): never => {
  throw error instanceof AttestationRefused ? refused() : error;
};

app.use(async (c, next) => {
  await next();
  c.header('Cache-Control', PRIVATE_NO_STORE);
});

app.post(
  '/attestations',
  vValidator('json', AppAttestVerifyInputSchema),
  async (c) => {
    const { attestation, challenge, keyId } = c.req.valid('json');
    const key = await verifyAttestation({
      appId: IOS_APP_ID,
      attestation: Buffer.from(attestation, 'base64'),
      challenge,
      keyId,
      now: new Date(),
    }).catch(asRefusal);
    if (!(await spendChallenge(challenge))) {
      throw refused();
    }
    await saveKey(keyId, key);
    return c.json({ env: key.env });
  },
);

app.post(
  '/assertions',
  vValidator('json', AppAttestRefreshInputSchema),
  async (c) => {
    const { assertion, challenge, keyId } = c.req.valid('json');
    const key = await readKey(keyId);
    if (!key) {
      throw refused();
    }
    const { counter } = await verifyAssertion({
      appId: IOS_APP_ID,
      assertion: Buffer.from(assertion, 'base64'),
      challenge,
      counter: key.counter,
      publicKey: key.publicKey,
    }).catch(asRefusal);
    // The counter's own condition stops a race between two assertions
    if (
      !(await spendChallenge(challenge)) ||
      !(await advanceCounter(keyId, counter))
    ) {
      throw refused();
    }
    return c.json({ env: key.env });
  },
);

export default app;
