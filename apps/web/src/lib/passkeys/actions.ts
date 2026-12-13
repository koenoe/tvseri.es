'use server';

import type { Passkeys } from '@tvseri.es/schemas';
import { passkeyDeviceName } from '@tvseri.es/utils/passkeys';
import { headers } from 'next/headers';

import { cookieViewer } from '@/auth/viewerContext';
import {
  finishPasskeyAddFor,
  type PasskeyCreation,
  type PasskeyError,
  removePasskeyFor,
  renamePasskeyFor,
  startPasskeyAddFor,
} from '@/lib/account/passkeys';
import { type ActionResult, actionError } from '@/lib/actions/result';

/**
 * Settings' passkeys (and the offer after sign-up), as the cookie's
 * adapters over `lib/account/passkeys`: each checks the session, then its
 * input there. Every change answers the whole list.
 */

type Answer<T> = Promise<ActionResult<T, PasskeyError>>;

const isId = (id: unknown): id is string =>
  typeof id === 'string' && id.length > 0;

/** An add's first step: the options `startRegistration` takes */
export async function startPasskeyAdd(): Answer<PasskeyCreation> {
  const ctx = await cookieViewer();
  return ctx ? startPasskeyAddFor(ctx) : actionError('unauthenticated');
}

/**
 * The browser's answer. The passkey starts with the name of the device the
 * browser runs on ("iPhone", "Mac"), which the member can change.
 */
export async function finishPasskeyAdd(response: unknown): Answer<Passkeys> {
  const ctx = await cookieViewer();
  if (!ctx) {
    return actionError('unauthenticated');
  }
  const name = passkeyDeviceName((await headers()).get('user-agent'));
  return finishPasskeyAddFor(ctx, { name, response });
}

export async function renamePasskey(
  id: string,
  name: string,
): Answer<Passkeys> {
  if (!isId(id)) {
    return actionError('invalid');
  }
  const ctx = await cookieViewer();
  return ctx ? renamePasskeyFor(ctx, id, name) : actionError('unauthenticated');
}

export async function removePasskey(id: string): Answer<Passkeys> {
  if (!isId(id)) {
    return actionError('invalid');
  }
  const ctx = await cookieViewer();
  return ctx ? removePasskeyFor(ctx, id) : actionError('unauthenticated');
}
