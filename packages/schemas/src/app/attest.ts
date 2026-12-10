import * as v from 'valibot';

/**
 * App Attest (Apple's DeviceCheck): the iOS app proves it is a genuine
 * install on a real Apple device, once per install, then trades a signed
 * assertion for a short-lived app token (`x-app-token`) the `/api/app/*`
 * door checks.
 *
 * Encoding, fixed on both sides: the challenge is an opaque ASCII string
 * the app hashes as its UTF-8 bytes (`clientDataHash` = SHA-256 of them,
 * for the attestation and for the assertion alike); the key id,
 * attestation and assertion travel as standard base64.
 */

/** How long a challenge may be answered: an attestation reaches Apple's server, which may ask the app to retry it (`serverUnavailable`) */
export const APP_ATTEST_CHALLENGE_LIFETIME_S = 10 * 60;

/** A key id as `DCAppAttestService.generateKey` makes it: base64 of a SHA-256 */
const KeyIdSchema = v.pipe(v.string(), v.regex(/^[A-Za-z0-9+/]{43}=$/));

const base64 = (maxLength: number) =>
  v.pipe(
    v.string(),
    v.nonEmpty(),
    v.maxLength(maxLength),
    v.regex(/^[A-Za-z0-9+/]+={0,2}$/),
  );

/** A challenge as the server minted it: a compact JWS */
const ChallengeSchema = v.pipe(
  v.string(),
  v.maxLength(512),
  v.regex(/^[\w-]+\.[\w-]+\.[\w-]+$/),
);

/**
 * `POST /api/app/attest/verify`, and the API's `POST /app-attest/attestations`:
 * a new key, attested by Apple (about 5 KB of CBOR; 16 KB of base64 leaves
 * room and stops a body that could only be junk)
 */
export const AppAttestVerifyInputSchema = v.object({
  attestation: base64(16_384),
  challenge: ChallengeSchema,
  keyId: KeyIdSchema,
});

/**
 * `POST /api/app/attest/refresh`, and the API's `POST /app-attest/assertions`:
 * an assertion over the challenge, signed by the attested key
 */
export const AppAttestRefreshInputSchema = v.object({
  assertion: base64(2048),
  challenge: ChallengeSchema,
  keyId: KeyIdSchema,
});

/** Which App Attest environment a key belongs to (its `aaguid`) */
export const AppAttestEnvSchema = v.picklist(['development', 'production']);

export type AppAttestEnv = v.InferOutput<typeof AppAttestEnvSchema>;

/** The API's answer to a verified attestation or assertion */
export const AttestedKeySchema = v.object({ env: AppAttestEnvSchema });

/** `POST /api/app/attest/challenge`: a one-time challenge */
export const AppAttestChallengeSchema = v.strictObject({
  challenge: v.string(),
});

export type AppAttestChallenge = v.InferOutput<typeof AppAttestChallengeSchema>;

/**
 * `verify` and `refresh`: the app token, and how many seconds it lives
 * (relative, so the device's clock doesn't matter)
 */
export const AppAttestTokenSchema = v.strictObject({
  expiresIn: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  token: v.string(),
});

export type AppAttestToken = v.InferOutput<typeof AppAttestTokenSchema>;
