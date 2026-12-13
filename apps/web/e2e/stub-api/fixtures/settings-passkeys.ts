import {
  AddPasskeySchema,
  type Passkeys,
  RenamePasskeySchema,
} from '@tvseri.es/schemas';
import {
  DEFAULT_PASSKEY_NAME,
  offersPasskey,
  PASSKEY_ALGORITHMS,
  PASSKEY_CHALLENGE_TTL,
  PASSKEY_LIMIT,
  PASSKEY_RP_NAME,
} from '@tvseri.es/utils/passkeys';
import * as v from 'valibot';

import type { StubRoute } from '../types.ts';
import { type SettingsViewer, settingsRoute } from './settings/http.ts';
import {
  openChallenge,
  ownerOfPasskey,
  passkeysOf,
  takeChallenge,
} from './settings/passkeys.ts';
import { fail, ok } from './show/http.ts';

/**
 * Settings' passkeys (`/me/passkeys`) on the settings store, by the API's
 * rules and schemas: ten at most, a challenge used once, a credential on one
 * account only, every change answering the whole list. The relying party is
 * `localhost`; an add is checked loosely (its `clientDataJSON` must be a
 * create for the open challenge), never its signature.
 */

const listOf = ({ id, state }: SettingsViewer): Passkeys => {
  const passkeys = passkeysOf(id);
  return {
    canAdd: passkeys.length < PASSKEY_LIMIT,
    offer: offersPasskey({
      count: passkeys.length,
      createdAt: state.user.createdAt,
      now: Date.now(),
    }),
    passkeys: passkeys.map(({ createdAt, id, lastUsedAt, name }) => ({
      createdAt,
      id,
      lastUsedAt,
      name,
    })),
  };
};

/** What `clientDataJSON` says, or null when it isn't a create's */
const createdFor = (clientDataJSON: string): string | null => {
  try {
    const data: unknown = JSON.parse(
      Buffer.from(clientDataJSON, 'base64url').toString('utf8'),
    );
    return typeof data === 'object' &&
      data !== null &&
      'type' in data &&
      data.type === 'webauthn.create' &&
      'challenge' in data &&
      typeof data.challenge === 'string'
      ? data.challenge
      : null;
  } catch {
    return null;
  }
};

const b64url = (text: string) => Buffer.from(text).toString('base64url');

export const routes: readonly StubRoute[] = [
  {
    handle: settingsRoute((_request, viewer) => ok(listOf(viewer))),
    path: '/me/passkeys',
  },
  {
    handle: settingsRoute((_request, viewer) => {
      const { state } = viewer;
      const passkeys = passkeysOf(viewer.id);
      if (passkeys.length >= PASSKEY_LIMIT) {
        return fail(409, 'PasskeyLimit');
      }
      // SimpleWebAuthn's `generateRegistrationOptions` answer, as the API's
      return ok({
        attestation: 'none',
        authenticatorSelection: {
          residentKey: 'required',
          userVerification: 'preferred',
        },
        challenge: openChallenge(viewer.id),
        excludeCredentials: passkeys.map(({ id, transports }) => ({
          id,
          transports,
          type: 'public-key',
        })),
        extensions: { credProps: true },
        hints: [],
        pubKeyCredParams: PASSKEY_ALGORITHMS.map((alg) => ({
          alg,
          type: 'public-key',
        })),
        rp: { id: 'localhost', name: PASSKEY_RP_NAME },
        timeout: PASSKEY_CHALLENGE_TTL * 1000,
        user: {
          displayName: state.user.name || state.user.username,
          id: b64url(state.user.id),
          name: state.user.email ?? state.user.username,
        },
      });
    }),
    method: 'POST',
    path: '/me/passkeys/options',
  },
  {
    handle: settingsRoute(({ body }, viewer) => {
      const input = v.safeParse(AddPasskeySchema, body);
      if (!input.success) {
        return fail(400, 'Invalid body');
      }
      const { name, response } = input.output;
      const challenge = createdFor(response.response.clientDataJSON);
      if (!challenge || !takeChallenge(viewer.id, challenge)) {
        return fail(400, 'PasskeyNotVerified');
      }
      const passkeys = passkeysOf(viewer.id);
      if (ownerOfPasskey(response.id) !== undefined) {
        return fail(409, 'PasskeyAlreadyAdded');
      }
      if (passkeys.length >= PASSKEY_LIMIT) {
        return fail(409, 'PasskeyLimit');
      }
      passkeys.unshift({
        createdAt: new Date().toISOString(),
        id: response.id,
        lastUsedAt: null,
        name: name ?? DEFAULT_PASSKEY_NAME,
        transports: response.response.transports ?? [],
      });
      return ok(listOf(viewer));
    }),
    method: 'POST',
    path: '/me/passkeys',
  },
  {
    handle: settingsRoute(({ body, params }, viewer) => {
      const input = v.safeParse(RenamePasskeySchema, body);
      if (!input.success) {
        return fail(400, 'Invalid body');
      }
      const passkeys = passkeysOf(viewer.id);
      const index = passkeys.findIndex((p) => p.id === params.id);
      const passkey = passkeys[index];
      if (!passkey) {
        return fail(404, 'PasskeyNotFound');
      }
      passkeys[index] = { ...passkey, name: input.output.name };
      return ok(listOf(viewer));
    }),
    method: 'PATCH',
    path: '/me/passkeys/:id',
  },
  {
    handle: settingsRoute(({ params }, viewer) => {
      const passkeys = passkeysOf(viewer.id);
      const index = passkeys.findIndex((p) => p.id === params.id);
      if (index < 0) {
        return fail(404, 'PasskeyNotFound');
      }
      passkeys.splice(index, 1);
      return ok(listOf(viewer));
    }),
    method: 'DELETE',
    path: '/me/passkeys/:id',
  },
];
