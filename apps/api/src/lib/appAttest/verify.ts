import { X509Certificate } from 'node:crypto';

import type { AppAttestEnv } from '@tvseri.es/schemas';
import { decode } from 'cbor2';

/**
 * Apple's server-side checks for App Attest
 * (developer.apple.com/documentation/devicecheck/validating-apps-that-connect-to-your-server),
 * by node-app-attest: the CBOR, the x5c chain to the App Attestation Root
 * CA (the library pins it; the copy matches Apple's
 * Apple_App_Attestation_Root_CA.pem, SHA-256 fingerprint 1C:B9:82:3B…C9:32),
 * the nonce, the key id, the RP ID, the counter, the aaguid and the
 * credential id. Two steps the library leaves to us are done here: the
 * certificates' validity dates, and (for an assertion) that the client data
 * is the challenge we issued, which the caller makes sure of by passing the
 * one it checked.
 *
 * Loaded on first use: the library and its X.509 parser stay out of every
 * other request's cold start.
 */

/** Any reason a key, its attestation or its assertion isn't taken */
export class AttestationRefused extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'AttestationRefused';
  }
}

const library = () => import('node-app-attest');

/** `<team>.<bundle>`, split where the library wants the halves */
const appIdParts = (appId: string) => {
  const dot = appId.indexOf('.');
  return {
    bundleIdentifier: appId.slice(dot + 1),
    teamIdentifier: appId.slice(0, dot),
  };
};

const refuse = (error: unknown): never => {
  throw error instanceof AttestationRefused
    ? error
    : new AttestationRefused(
        error instanceof Error ? error.message : 'not verified',
      );
};

/** Apple: "verify the validity of the certificates" (the library checks only their signatures) */
function checkDates(attestation: Uint8Array, now: Date): void {
  const decoded = decode(attestation) as { attStmt: { x5c: Uint8Array[] } };
  for (const der of decoded.attStmt.x5c) {
    const certificate = new X509Certificate(der);
    if (
      now < new Date(certificate.validFrom) ||
      now > new Date(certificate.validTo)
    ) {
      throw new AttestationRefused('certificate outside its validity');
    }
  }
}

export type VerifiedAttestation = Readonly<{
  /** `apple_bundle_version_01`, when Apple sent it */
  bundleVersion?: string;
  env: AppAttestEnv;
  /** The attested key, SPKI PEM: it checks every later assertion */
  publicKey: string;
  /** For a later fraud-risk check with Apple; kept, not read yet */
  receipt: Uint8Array;
  /** `apple_validation_category_01`, when Apple sent it */
  validationCategory?: number;
}>;

/**
 * A new key's attestation, made over SHA-256 of `challenge`'s UTF-8 bytes.
 * Both environments are taken: a development key can only come from a
 * build signed by our own team, as the RP ID proves.
 */
export async function verifyAttestation(
  input: Readonly<{
    appId: string;
    attestation: Uint8Array;
    challenge: string;
    keyId: string;
    now: Date;
  }>,
): Promise<VerifiedAttestation> {
  try {
    const { verifyAttestation: verify } = await library();
    const result = verify({
      ...appIdParts(input.appId),
      allowDevelopmentEnvironment: true,
      attestation: input.attestation,
      challenge: input.challenge,
      keyId: input.keyId,
    });
    checkDates(input.attestation, input.now);
    return {
      env: result.environment,
      publicKey: result.publicKey,
      receipt: new Uint8Array(result.receipt),
      ...(result.bundleVersion !== undefined && {
        bundleVersion: result.bundleVersion,
      }),
      ...(result.validationCategory !== undefined && {
        validationCategory: result.validationCategory,
      }),
    };
  } catch (error) {
    return refuse(error);
  }
}

/**
 * An assertion over `challenge` (its UTF-8 bytes are the client data), by
 * the stored key, whose counter must pass the stored one: a replayed
 * assertion never does
 */
export async function verifyAssertion(
  input: Readonly<{
    appId: string;
    assertion: Uint8Array;
    challenge: string;
    counter: number;
    publicKey: string;
  }>,
): Promise<Readonly<{ counter: number }>> {
  try {
    const { verifyAssertion: verify } = await library();
    const { signCount } = verify({
      ...appIdParts(input.appId),
      assertion: input.assertion,
      payload: input.challenge,
      publicKey: input.publicKey,
      signCount: input.counter,
    });
    return { counter: signCount };
  } catch (error) {
    return refuse(error);
  }
}
