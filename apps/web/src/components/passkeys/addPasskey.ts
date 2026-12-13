import type { RegistrationResponseJSON } from '@simplewebauthn/browser';
import type { Passkeys } from '@tvseri.es/schemas';

import type { PasskeyError } from '@/lib/account/passkeys';
import { settled } from '@/lib/actions/settled';
import { finishPasskeyAdd, startPasskeyAdd } from '@/lib/passkeys/actions';

type AddOutcome = Readonly<
  | { kind: 'added'; list: Passkeys }
  /** The member closed the browser's sheet (or it timed out): say nothing */
  | { kind: 'cancelled' }
  | { kind: 'refused'; error: PasskeyError }
>;

/** What the browser's `navigator.credentials.create()` refusal means here */
function ceremonyOutcome(error: unknown): AddOutcome {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'AbortError') {
    return { kind: 'cancelled' };
  }
  // The device has one of the account's passkeys (the options exclude them)
  if (name === 'InvalidStateError') {
    return { error: 'already-added', kind: 'refused' };
  }
  return { error: 'failed', kind: 'refused' };
}

/**
 * Settings' Add a passkey and the offer after sign-up: the server's
 * options, the browser's sheet, the server's check. Never throws.
 * Loads `@simplewebauthn/browser` on demand so Home and Settings don't ship it
 * in first-load JS.
 */
export async function addPasskey(): Promise<AddOutcome> {
  const started = await settled(startPasskeyAdd);
  if (!started.ok) {
    return { error: started.error, kind: 'refused' };
  }
  let response: RegistrationResponseJSON;
  try {
    const { startRegistration } = await import('@simplewebauthn/browser');
    response = await startRegistration({ optionsJSON: started.data });
  } catch (error) {
    return ceremonyOutcome(error);
  }
  const finished = await settled(() => finishPasskeyAdd(response));
  return finished.ok
    ? { kind: 'added', list: finished.data }
    : { error: finished.error, kind: 'refused' };
}
