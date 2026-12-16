import { vValidator } from '@hono/valibot-validator';
import {
  AddPasskeySchema,
  type Passkeys,
  RenamePasskeySchema,
} from '@tvseri.es/schemas';
import {
  DEFAULT_PASSKEY_NAME,
  offersPasskey,
  PASSKEY_CHALLENGE_TTL,
  PASSKEY_LIMIT,
  passkeySummaries,
} from '@tvseri.es/utils/passkeys';
import { Hono } from 'hono';

import {
  addPasskey,
  keepPasskeyChallenge,
  readPasskeys,
  removePasskey,
  renamePasskey,
  usePasskeyChallenge,
} from '@/lib/db/passkeys';
import { tellPasskeyAdded } from '@/lib/passkeys/addedEmail';
import {
  PasskeyConflict,
  PasskeyNotFound,
  PasskeyRefused,
} from '@/lib/passkeys/errors';
import {
  checkPasskeyRegistration,
  passkeyCreationOptions,
} from '@/lib/passkeys/registration';
import { apiRelyingParty } from '@/lib/passkeys/relyingParty';
import { requireRecentSignIn, type SignedInVariables } from '@/middleware/auth';

/**
 * Settings' passkeys (web and app), behind `/me`'s `requireAuth()`: adding
 * one checks the session's own account at both steps, so a passkey only
 * ever lands on the account that's signed in. Every change answers the
 * whole list, as Settings shows it.
 */
const app = new Hono<{ Variables: SignedInVariables }>();

const listOf = async (
  user: Readonly<{ createdAt?: string; id: string }>,
): Promise<Passkeys> => {
  const { passkeys } = await readPasskeys(user.id);
  return {
    canAdd: passkeys.size < PASSKEY_LIMIT,
    offer: offersPasskey({
      count: passkeys.size,
      createdAt: user.createdAt,
      now: Date.now(),
    }),
    passkeys: passkeySummaries(passkeys),
  };
};

app.get('/', async (c) => c.json(await listOf(c.get('auth').user)));

// Starts an add: WebAuthn's creation options, its challenge kept for five
// minutes. Both steps want a recent sign-in: a passkey is a way in
app.post('/options', requireRecentSignIn(), async (c) => {
  const { user } = c.get('auth');
  const { passkeys } = await readPasskeys(user.id);
  if (passkeys.size >= PASSKEY_LIMIT) {
    throw new PasskeyConflict('PasskeyLimit');
  }
  const options = await passkeyCreationOptions({
    existing: passkeys,
    rp: apiRelyingParty(),
    user,
  });
  await keepPasskeyChallenge(user.id, {
    expiresAt: Date.now() + PASSKEY_CHALLENGE_TTL * 1000,
    value: options.challenge,
  });
  return c.json(options);
});

// Finishes it: the challenge is used up first, whatever the answer; an
// expired or used one is refused like any answer that doesn't check out
app.post(
  '/',
  requireRecentSignIn(),
  vValidator('json', AddPasskeySchema),
  async (c) => {
    const { user } = c.get('auth');
    const { name, response } = c.req.valid('json');
    const { challenge } = await readPasskeys(user.id);
    if (
      !challenge ||
      !(await usePasskeyChallenge(user.id, challenge.value)) ||
      challenge.expiresAt <= Date.now()
    ) {
      throw new PasskeyRefused('PasskeyNotVerified');
    }
    const { id, ...checked } = await checkPasskeyRegistration({
      challenge: challenge.value,
      response,
      rp: apiRelyingParty(),
    });
    const at = new Date();
    const kept = name ?? DEFAULT_PASSKEY_NAME;
    const added = await addPasskey(user.id, id, {
      ...checked,
      createdAt: at.toISOString(),
      name: kept,
    });
    if (added !== 'added') {
      throw new PasskeyConflict(
        added === 'taken' ? 'PasskeyAlreadyAdded' : 'PasskeyLimit',
      );
    }
    await tellPasskeyAdded(user, { at, name: kept });
    return c.json(await listOf(user));
  },
);

app.patch('/:id', vValidator('json', RenamePasskeySchema), async (c) => {
  const { user } = c.get('auth');
  if (
    !(await renamePasskey(user.id, c.req.param('id'), c.req.valid('json').name))
  ) {
    throw new PasskeyNotFound('PasskeyNotFound');
  }
  return c.json(await listOf(user));
});

app.delete('/:id', async (c) => {
  const { user } = c.get('auth');
  if (!(await removePasskey(user.id, c.req.param('id')))) {
    throw new PasskeyNotFound('PasskeyNotFound');
  }
  return c.json(await listOf(user));
});

export default app;
