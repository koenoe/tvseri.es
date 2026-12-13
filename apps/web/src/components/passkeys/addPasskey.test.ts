import type { WebAuthnErrorCode } from '@simplewebauthn/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const actions = vi.hoisted(() => ({
  finishPasskeyAdd: vi.fn(),
  startPasskeyAdd: vi.fn(),
}));
vi.mock('@/lib/passkeys/actions', () => actions);
const browser = vi.hoisted(() => ({ startRegistration: vi.fn() }));
vi.mock('@simplewebauthn/browser', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@simplewebauthn/browser')>()),
  startRegistration: browser.startRegistration,
}));
vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: () => false,
}));

const { WebAuthnError } = await import('@simplewebauthn/browser');
const { addPasskey } = await import('./addPasskey');

const OPTIONS = { challenge: 'Y2g', rp: { name: 'tvseri.es' } };
const RESPONSE = { id: 'bmV3' };
const LIST = { canAdd: true, offer: false, passkeys: [] };

const ceremonyError = (
  name: string,
  code: WebAuthnErrorCode = 'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY',
) =>
  new WebAuthnError({
    cause: new Error(name),
    code,
    message: name,
    name,
  });

beforeEach(() => {
  actions.startPasskeyAdd.mockReset().mockResolvedValue({
    data: OPTIONS,
    ok: true,
  });
  actions.finishPasskeyAdd.mockReset().mockResolvedValue({
    data: LIST,
    ok: true,
  });
  browser.startRegistration.mockReset().mockResolvedValue(RESPONSE);
});

describe('addPasskey', () => {
  it('hands the server’s options to the browser and its answer back', async () => {
    expect(await addPasskey()).toEqual({ kind: 'added', list: LIST });
    expect(browser.startRegistration).toHaveBeenCalledWith({
      optionsJSON: OPTIONS,
    });
    expect(actions.finishPasskeyAdd).toHaveBeenCalledWith(RESPONSE);
  });

  it.each(['NotAllowedError', 'AbortError'])(
    'is a quiet cancel on %s, sending nothing',
    async (name) => {
      browser.startRegistration.mockRejectedValue(ceremonyError(name));
      expect(await addPasskey()).toEqual({ kind: 'cancelled' });
      expect(actions.finishPasskeyAdd).not.toHaveBeenCalled();
    },
  );

  it('says a device that has one already has one (InvalidStateError)', async () => {
    browser.startRegistration.mockRejectedValue(
      ceremonyError(
        'InvalidStateError',
        'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED',
      ),
    );
    expect(await addPasskey()).toEqual({
      error: 'already-added',
      kind: 'refused',
    });
  });

  it('fails plainly on any other browser error', async () => {
    browser.startRegistration.mockRejectedValue(new TypeError('boom'));
    expect(await addPasskey()).toEqual({ error: 'failed', kind: 'refused' });
  });

  it('passes the server’s refusals on, at either step', async () => {
    actions.startPasskeyAdd.mockResolvedValue({ error: 'limit', ok: false });
    expect(await addPasskey()).toEqual({ error: 'limit', kind: 'refused' });
    expect(browser.startRegistration).not.toHaveBeenCalled();

    actions.startPasskeyAdd.mockResolvedValue({ data: OPTIONS, ok: true });
    actions.finishPasskeyAdd.mockResolvedValue({
      error: 'already-added',
      ok: false,
    });
    expect(await addPasskey()).toEqual({
      error: 'already-added',
      kind: 'refused',
    });
  });

  it('is a failure, not a crash, when an action throws', async () => {
    actions.finishPasskeyAdd.mockRejectedValue(new Error('network'));
    expect(await addPasskey()).toEqual({ error: 'failed', kind: 'refused' });
  });
});
