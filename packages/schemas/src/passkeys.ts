import * as v from 'valibot';

/**
 * Passkeys in Settings, over the API (`/me/passkeys`). The ceremonies'
 * own JSON (WebAuthn's options and responses) is checked by SimpleWebAuthn
 * on the server; these schemas only check its shape on the way in.
 */

/** The longest name a passkey can have */
const PASSKEY_NAME_MAX = 50;

/** A passkey's name: the device it was added on, renamed by the member */
export const PasskeyNameSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1, 'Give the passkey a name.'),
  v.maxLength(
    PASSKEY_NAME_MAX,
    `Keep the name under ${PASSKEY_NAME_MAX + 1} characters.`,
  ),
);

/** A passkey as Settings lists it: never its key */
export const PasskeySchema = v.object({
  createdAt: v.string(),
  /** The credential id (base64url) */
  id: v.string(),
  /** Never used to sign in yet: `null` */
  lastUsedAt: v.nullable(v.string()),
  name: v.string(),
});

export type Passkey = v.InferOutput<typeof PasskeySchema>;

/** `GET /me/passkeys`, and the answer of every change: newest first */
export const PasskeysSchema = v.object({
  /** Below the account's limit: Add a passkey is offered */
  canAdd: v.boolean(),
  /**
   * A new account (the last day) with none yet: the quiet offer after
   * sign-up, shown once per device (`offersPasskey`)
   */
  offer: v.boolean(),
  passkeys: v.array(PasskeySchema),
});

export type Passkeys = v.InferOutput<typeof PasskeysSchema>;

/** `PATCH /me/passkeys/:id` */
export const RenamePasskeySchema = v.object({ name: PasskeyNameSchema });

/** WebAuthn's ids and challenges, as the browser and the app send them */
export const Base64UrlSchema = v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]+$/));

/**
 * `POST /me/passkeys/options`' answer: WebAuthn's creation options as JSON
 * (`PublicKeyCredentialCreationOptionsJSON`), checked for what a client
 * reads and the browser's `create()` needs; the rest passes through
 */
export const PasskeyCreationOptionsSchema = v.looseObject({
  challenge: Base64UrlSchema,
  excludeCredentials: v.optional(
    v.array(
      v.looseObject({ id: Base64UrlSchema, type: v.literal('public-key') }),
    ),
  ),
  pubKeyCredParams: v.array(
    v.looseObject({ alg: v.number(), type: v.literal('public-key') }),
  ),
  rp: v.looseObject({ id: v.optional(v.string()), name: v.string() }),
  user: v.looseObject({
    displayName: v.string(),
    id: Base64UrlSchema,
    name: v.string(),
  }),
});

export type PasskeyCreationOptions = v.InferOutput<
  typeof PasskeyCreationOptionsSchema
>;

/** WebAuthn's registration response as JSON (`RegistrationResponseJSON`) */
export const PasskeyRegistrationResponseSchema = v.looseObject({
  clientExtensionResults: v.optional(v.record(v.string(), v.unknown()), {}),
  id: Base64UrlSchema,
  rawId: Base64UrlSchema,
  response: v.looseObject({
    attestationObject: Base64UrlSchema,
    clientDataJSON: Base64UrlSchema,
    transports: v.optional(v.array(v.string())),
  }),
  type: v.literal('public-key'),
});

export type PasskeyRegistrationResponse = v.InferOutput<
  typeof PasskeyRegistrationResponseSchema
>;

/** `POST /me/passkeys`: the new passkey and the name it starts with */
export const AddPasskeySchema = v.object({
  name: v.optional(PasskeyNameSchema),
  response: PasskeyRegistrationResponseSchema,
});

export type AddPasskey = v.InferOutput<typeof AddPasskeySchema>;
