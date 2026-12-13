import { expect, type Page, test } from '@playwright/test';
import { createTestAuthenticator } from '@tvseri.es/utils/passkeyAuthenticator';

/**
 * Passkey sign-in on the start page with Chromium's virtual authenticator
 * (DevTools' WebAuthn domain, so Chromium only): a platform passkey for
 * the harness's `localhost` relying party, put on an account as Settings
 * would, signs the member in and the site gets its code.
 */
test.describe('passkey', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'the virtual authenticator is a Chromium DevTools domain',
  );

  /** A passkey on a fresh account, in the page's virtual authenticator */
  async function withPasskey(page: Page) {
    const userId = `passkey-${Date.now().toString(36)}`;
    const passkey = createTestAuthenticator();
    const seeded = await page.request.post('/__test/passkey', {
      data: {
        id: passkey.id,
        publicKey: Buffer.from(passkey.publicKey).toString('base64url'),
        userId,
      },
    });
    expect(seeded.ok()).toBe(true);

    const cdp = await page.context().newCDPSession(page);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId } = await cdp.send(
      'WebAuthn.addVirtualAuthenticator',
      {
        options: {
          automaticPresenceSimulation: true,
          hasResidentKey: true,
          hasUserVerification: true,
          isUserVerified: true,
          protocol: 'ctap2',
          transport: 'internal',
        },
      },
    );
    await cdp.send('WebAuthn.addCredential', {
      authenticatorId,
      credential: {
        credentialId: Buffer.from(passkey.id, 'base64url').toString('base64'),
        isResidentCredential: true,
        privateKey: passkey.privateKeyPkcs8,
        rpId: 'localhost',
        signCount: 0,
        userHandle: Buffer.from(userId).toString('base64'),
      },
    });
  }

  const expectSignedIn = async (page: Page) => {
    await expect(
      page.getByRole('heading', { name: 'Site callback' }),
    ).toBeVisible();
    expect(await page.locator('#query').textContent()).toContain('"code"');
  };

  test('the email field’s autofill: the passkey signs in without a click', async ({
    page,
  }) => {
    await withPasskey(page);
    // The virtual authenticator answers the field's conditional request
    // as a member picking the passkey from the autofill list would
    await page.goto('/start');
    await expectSignedIn(page);
  });

  test('Sign in with a passkey, where the browser has no autofill for it', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      PublicKeyCredential.isConditionalMediationAvailable = async () => false;
    });
    await withPasskey(page);
    await page.goto('/start');
    const button = page.getByRole('button', { name: 'Sign in with a passkey' });
    await expect(button).toBeVisible();
    await button.click();
    await expectSignedIn(page);
  });
});
