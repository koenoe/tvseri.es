import { describe, expect, it } from 'vitest';

import {
  PASSKEY_LIMIT_LINE,
  PASSKEY_REAUTH_ACTION,
  passkeyErrorText,
} from './passkeyCopy';

describe('passkeyErrorText', () => {
  it('says a device that has one already has one, whichever step found out', () => {
    expect(passkeyErrorText('add', 'already-added')).toBe(
      'This device already has a passkey for your account.',
    );
  });

  it('names the step that failed', () => {
    expect(passkeyErrorText('add', 'failed')).toBe(
      'Couldn’t add the passkey. Try again.',
    );
    expect(passkeyErrorText('rename', 'failed')).toBe(
      'Couldn’t rename the passkey. Try again.',
    );
    expect(passkeyErrorText('remove', 'failed')).toBe(
      'Couldn’t remove the passkey. Try again.',
    );
  });

  it('asks for a new try when the answer didn’t check out', () => {
    expect(passkeyErrorText('add', 'not-verified')).toBe(
      'That passkey couldn’t be checked. Try adding it again.',
    );
  });

  it('says the limit as the list does', () => {
    expect(passkeyErrorText('add', 'limit')).toBe(PASSKEY_LIMIT_LINE);
    expect(PASSKEY_LIMIT_LINE).toBe(
      'You have 10 passkeys, the most an account can have. Remove one to add another.',
    );
  });

  it('asks for a recent sign-in, its action saying what to do', () => {
    expect(passkeyErrorText('add', 'reauth-required')).toBe(
      'For your security, adding a passkey needs a recent sign-in.',
    );
    expect(PASSKEY_REAUTH_ACTION).toBe('Sign in again');
  });

  it('asks for a reload in a tab older than the site', () => {
    expect(passkeyErrorText('remove', 'outdated')).toBe(
      'tvseri.es has been updated. Reload to try again.',
    );
  });
});
