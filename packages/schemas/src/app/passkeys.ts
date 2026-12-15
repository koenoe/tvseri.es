import * as v from 'valibot';

import { PasskeyNameSchema } from '../passkeys';

/**
 * Settings' Passkeys in the app, over the same API calls as the web's.
 * Strict, like every app answer: fields are only ever added. Times are
 * instants: the app words them ("Added 3 Dec", "Last used yesterday").
 */

const Base64UrlSchema = v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]+$/));

const AppPasskeySchema = v.strictObject({
  /** ISO instant */
  createdAt: v.string(),
  /** The credential id, base64url: the path of its rename and remove */
  id: v.string(),
  /** ISO instant; `null` until it first signs in */
  lastUsedAt: v.nullable(v.string()),
  /** "iPhone": the device it was added on, or the member's own name */
  name: v.string(),
});

const WordsSchema = v.pipe(v.string(), v.nonEmpty());

/**
 * The page's words, the web's own (`passkeyCopy.ts`), so a wording change
 * never waits on an App Store release. Static only: the app words the days
 * after `dates`' words, and keeps "Remove {name}?" as a format of its own.
 */
const AppPasskeyWordsSchema = v.strictObject({
  /** Add a passkey's card: its button, its line at the limit and below it */
  add: v.strictObject({
    action: WordsSchema,
    limit: WordsSchema,
    line: WordsSchema,
    title: WordsSchema,
  }),
  /** "Added Nov 3 · Last used yesterday": the words before each day */
  dates: v.strictObject({
    added: WordsSchema,
    lastUsed: WordsSchema,
    unused: WordsSchema,
  }),
  /** The toast once a step is done */
  done: v.strictObject({
    add: WordsSchema,
    remove: WordsSchema,
    rename: WordsSchema,
  }),
  empty: v.strictObject({ body: WordsSchema, title: WordsSchema }),
  /** The toast when a step fails */
  errors: v.strictObject({
    addFailed: WordsSchema,
    alreadyAdded: WordsSchema,
    gone: WordsSchema,
    notVerified: WordsSchema,
    /** 403 `ReauthRequired`: the sign-in is too old to add one */
    reauth: WordsSchema,
    removeFailed: WordsSchema,
    renameFailed: WordsSchema,
  }),
  lede: WordsSchema,
  /** The action beside `errors.reauth`: a fresh sign-in */
  reauthAction: WordsSchema,
  remove: v.strictObject({ confirm: WordsSchema, message: WordsSchema }),
});

export type AppPasskeyWords = v.InferOutput<typeof AppPasskeyWordsSchema>;

/**
 * `GET /api/app/me/passkeys`, and the answer of every add, rename and
 * remove: newest first
 */
export const AppPasskeysSchema = v.strictObject({
  /** Below the account's limit: Add a passkey is offered */
  canAdd: v.boolean(),
  /**
   * A new account (the last day) with none yet: offer one once, quietly,
   * after sign-up; the app keeps its Not now per account
   */
  offer: v.boolean(),
  passkeys: v.array(AppPasskeySchema),
  words: AppPasskeyWordsSchema,
});

export type AppPasskeys = v.InferOutput<typeof AppPasskeysSchema>;

/**
 * `POST /api/app/me/passkeys/options`: what the platform passkey provider
 * needs to create one (`ASAuthorizationPlatformPublicKeyCredentialProvider`):
 * all bytes as base64url. The challenge works once, for five minutes.
 */
export const AppPasskeyCreationSchema = v.strictObject({
  challenge: Base64UrlSchema,
  /** The account's passkeys, so a device that has one says so */
  excludeCredentialIds: v.array(Base64UrlSchema),
  /** The relying party: the provider's `relyingPartyIdentifier` */
  rpId: v.string(),
  /** The user handle (the account id's bytes) */
  userId: Base64UrlSchema,
  /** The account's address, shown in the passkey manager */
  userName: v.string(),
});

export type AppPasskeyCreation = v.InferOutput<typeof AppPasskeyCreationSchema>;

/**
 * `POST /api/app/me/passkeys`: the platform's registration
 * (`ASAuthorizationPlatformPublicKeyCredentialRegistration`), bytes as
 * base64url, and the name it starts with (the device's model)
 */
export const AppAddPasskeyInputSchema = v.strictObject({
  attestationObject: Base64UrlSchema,
  clientDataJSON: Base64UrlSchema,
  credentialId: Base64UrlSchema,
  name: PasskeyNameSchema,
});

export type AppAddPasskeyInput = v.InferOutput<typeof AppAddPasskeyInputSchema>;

/** `PATCH /api/app/me/passkeys/[id]` */
export const AppRenamePasskeyInputSchema = v.strictObject({
  name: PasskeyNameSchema,
});
