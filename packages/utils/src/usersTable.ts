import { encodeToBase64Url } from './stringBase64Url';
import toSlug from './toSlug';

/**
 * The Users table's keys. The auth service writes a new user and the API
 * reads, renames and deletes one, so both build every key here.
 *
 * - `USER#<id>`: the user item (`pk`);
 * - `EMAIL#<base64url email>`: the user's `gsi1pk`, and the `pk` of the
 *   email's claim item (`{ pk, userId }`), written with every new user so
 *   one address can never get two accounts;
 * - `USERNAME#<username>`: the user's `gsi2pk`;
 * - `HANDLE#<username>`: the username's claim item (`{ pk, userId }`);
 * - `APPLE#<sub>`: an Apple Account's claim item (`{ pk, userId }`), so the
 *   same Apple ID always returns to the same user, whatever address it
 *   shares;
 * - `APPLE_TOKENS#<userId>`: the user's Apple refresh tokens, sealed, per
 *   client they were issued to (`{ pk, sub, tokens }`), revoked when the
 *   account is deleted;
 * - `PASSKEY#<credential id>`: a passkey's claim item (`{ pk, userId }`),
 *   so a sign-in finds the account from the credential the browser returns;
 * - `PASSKEYS#<userId>`: the user's passkeys, by credential id
 *   (`{ pk, userId, credentials }`), plus the challenge of an add in
 *   progress (`challenge`, `challengeExpiresAt`).
 */
export const USER_KEY_PREFIX = 'USER#';

export const userKey = (userId: string) => `${USER_KEY_PREFIX}${userId}`;

/** An address as stored and looked up: trimmed, lowercase */
export const normaliseEmail = (email: string) => email.trim().toLowerCase();

export const emailKey = (email: string) =>
  `EMAIL#${encodeToBase64Url(normaliseEmail(email))}`;

/**
 * A username's index key. Lookups take what someone typed; a stored
 * username is already in this slug form (`UsernameSchema`, generated
 * handles), so writes get the same key.
 */
export const usernameKey = (username: string) => `USERNAME#${toSlug(username)}`;

/**
 * A username's claim: deleted only by the user it names, so sign-up and
 * rename always claim the same item.
 */
export const handleClaimKey = (username: string) => `HANDLE#${username}`;

/** An Apple Account's claim, by Apple's stable user id (`sub`) */
export const appleClaimKey = (sub: string) => `APPLE#${sub}`;

/** A user's sealed Apple refresh tokens, revoked on account deletion */
export const appleTokensKey = (userId: string) => `APPLE_TOKENS#${userId}`;

/** A passkey's claim, by its credential id (base64url, as WebAuthn sends it) */
export const passkeyClaimKey = (credentialId: string) =>
  `PASSKEY#${credentialId}`;

/** A user's passkeys, read whole for Settings, a sign-in and deletion */
export const passkeysKey = (userId: string) => `PASSKEYS#${userId}`;
