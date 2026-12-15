import 'server-only';

import { REAUTH_REQUIRED } from '@tvseri.es/constants';
import {
  AddPasskeySchema,
  type PasskeyCreationOptions,
  PasskeyCreationOptionsSchema,
  type Passkeys,
  PasskeysSchema,
  RenamePasskeySchema,
} from '@tvseri.es/schemas';
import { offersPasskey } from '@tvseri.es/utils/passkeys';
import * as v from 'valibot';

import type { ViewerContext } from '@/auth/viewerContext';
import { apiFailure } from '@/lib/actions/apiFailure';
import {
  type ActionError,
  type ActionResult,
  actionError,
  okResult,
} from '@/lib/actions/result';
import { apiFetch } from '@/lib/api/client';

/**
 * Settings' passkeys over the API (`/me/passkeys`), for the web's actions
 * and the app's routes alike. The token is enough (no `GET /me`). Every
 * change answers the whole list, as Settings shows it.
 */

/**
 * An add's own refusals: the browser's answer didn't check out or its
 * challenge was used or expired (`not-verified`, start again), the passkey
 * is on an account already, the account has its ten, or the session signed
 * in too long ago (`reauth-required`: sign in again, then add)
 */
export type PasskeyError =
  | ActionError
  | 'already-added'
  | 'limit'
  | 'not-verified'
  | 'reauth-required';

type Token = Pick<ViewerContext, 'accessToken'>;

const ADD_REFUSALS = {
  // whatever the API's code (an expired challenge, a bad answer): start again
  400: 'not-verified',
  403: { code: REAUTH_REQUIRED, error: 'reauth-required' },
  409: [
    { code: 'PasskeyAlreadyAdded', error: 'already-added' },
    { code: 'PasskeyLimit', error: 'limit' },
  ],
} as const;

/** The API's creation options, as the browser's `create()` takes them */
export type PasskeyCreation = PasskeyCreationOptions;

/** `GET /me/passkeys`: a read, so a failure throws (the hole's error) */
export const readPasskeysFor = (ctx: Token): Promise<Passkeys> =>
  apiFetch('/me/passkeys', {
    accessToken: ctx.accessToken,
    schema: PasskeysSchema,
  });

/**
 * Whether Home offers a passkey after sign-up: read only for an account made
 * in the last day (the API then says whether it has none yet). An offer is
 * never worth a failed slot: a failed read is no offer.
 */
export async function passkeyOfferFor(
  ctx: Token,
  createdAt: string | undefined,
): Promise<boolean> {
  if (!offersPasskey({ count: 0, createdAt, now: Date.now() })) {
    return false;
  }
  try {
    return (await readPasskeysFor(ctx)).offer;
  } catch {
    return false;
  }
}

/** `POST /me/passkeys/options`: an add's start, its challenge good for five minutes */
export async function startPasskeyAddFor(
  ctx: Token,
): Promise<ActionResult<PasskeyCreation, PasskeyError>> {
  try {
    return okResult(
      await apiFetch('/me/passkeys/options', {
        accessToken: ctx.accessToken,
        method: 'POST',
        schema: PasskeyCreationOptionsSchema,
      }),
    );
  } catch (error) {
    return apiFailure('passkeys', error, ADD_REFUSALS);
  }
}

/**
 * `POST /me/passkeys`: the browser's (or the app's) registration and the
 * name it starts with. Checked here first, so nothing malformed is sent.
 */
export async function finishPasskeyAddFor(
  ctx: Token,
  input: unknown,
): Promise<ActionResult<Passkeys, PasskeyError>> {
  const body = v.safeParse(AddPasskeySchema, input);
  if (!body.success) {
    return actionError('invalid');
  }
  try {
    return okResult(
      await apiFetch('/me/passkeys', {
        accessToken: ctx.accessToken,
        body: body.output,
        method: 'POST',
        schema: PasskeysSchema,
      }),
    );
  } catch (error) {
    return apiFailure('passkeys', error, ADD_REFUSALS);
  }
}

/** `PATCH /me/passkeys/:id`: a name of 1 to 50 characters, trimmed */
export async function renamePasskeyFor(
  ctx: Token,
  id: string,
  name: unknown,
): Promise<ActionResult<Passkeys, PasskeyError>> {
  const body = v.safeParse(RenamePasskeySchema, { name });
  if (!body.success) {
    return actionError('invalid');
  }
  try {
    return okResult(
      await apiFetch('/me/passkeys/:id', {
        accessToken: ctx.accessToken,
        body: body.output,
        method: 'PATCH',
        params: { id },
        schema: PasskeysSchema,
      }),
    );
  } catch (error) {
    return apiFailure('passkeys', error);
  }
}

/** `DELETE /me/passkeys/:id` */
export async function removePasskeyFor(
  ctx: Token,
  id: string,
): Promise<ActionResult<Passkeys, PasskeyError>> {
  try {
    return okResult(
      await apiFetch('/me/passkeys/:id', {
        accessToken: ctx.accessToken,
        method: 'DELETE',
        params: { id },
        schema: PasskeysSchema,
      }),
    );
  } catch (error) {
    return apiFailure('passkeys', error);
  }
}
