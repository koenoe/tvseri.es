'use server';

import type { PasskeyCreationOptions, Passkeys } from '@tvseri.es/schemas';
import { passkeyDeviceName } from '@tvseri.es/utils/passkeys';
import { headers } from 'next/headers';

import { cookieViewer, type ViewerContext } from '@/auth/viewerContext';
import {
  finishPasskeyAddFor,
  type PasskeyError,
  removePasskeyFor,
  renamePasskeyFor,
  startPasskeyAddFor,
} from '@/lib/account/passkeys';
import { apiFailure } from '@/lib/actions/apiFailure';
import { type ActionResult, actionError } from '@/lib/actions/result';

/**
 * Settings' passkeys, as the cookie's adapters over `lib/account/passkeys`:
 * each checks the session, then its input there. Every change answers the
 * whole list.
 */

type Answer<T> = Promise<ActionResult<T, PasskeyError>>;

/** The core's answer for the cookie's viewer; signed out has its own word */
async function asViewer<T>(run: (ctx: ViewerContext) => Answer<T>): Answer<T> {
  const ctx = await cookieViewer();
  return ctx
    ? run(ctx).catch((error) => apiFailure('passkeys', error))
    : actionError('unauthenticated');
}

const isId = (id: unknown): id is string =>
  typeof id === 'string' && id.length > 0;

/** An add's first step: the options `startRegistration` takes */
export async function startPasskeyAdd(): Answer<PasskeyCreationOptions> {
  return asViewer(startPasskeyAddFor);
}

/**
 * The browser's answer. The passkey starts with the name of the device the
 * browser runs on ("iPhone", "Mac"), which the member can change.
 */
export async function finishPasskeyAdd(response: unknown): Answer<Passkeys> {
  return asViewer(async (ctx) => {
    const name = passkeyDeviceName((await headers()).get('user-agent'));
    return finishPasskeyAddFor(ctx, { name, response });
  });
}

export async function renamePasskey(
  id: string,
  name: string,
): Answer<Passkeys> {
  return isId(id)
    ? asViewer((ctx) => renamePasskeyFor(ctx, id, name))
    : actionError('invalid');
}

export async function removePasskey(id: string): Answer<Passkeys> {
  return isId(id)
    ? asViewer((ctx) => removePasskeyFor(ctx, id))
    : actionError('invalid');
}
