import * as v from 'valibot';

/**
 * What a failed `/api/app/*` answer says, by status:
 * - 401 `Unauthorized`: refresh the token and ask again;
 * - 401 `AccountGone`: the account is deleted, sign out;
 * - 401 `IntegrityRequired`: no good app token (`x-app-token`) while the
 *   server enforces App Attest: get a new one (refresh, else attest again)
 *   and ask once more;
 * - 401 `IntegrityRefused`: the attest routes won't take this key, its
 *   attestation or its assertion: drop the key and attest a new one;
 * - 426 `UpgradeRequired`: the build is under the minimum, show Update;
 * - 503 `Unavailable`: the token couldn't be checked, ask again after
 *   `Retry-After`, keep the session;
 * - 404 `NotFound`: no such series, season or episode (an adult series
 *   neither), drop what was kept for it; also a path the server has no
 *   route for;
 * - 502 `Failed`: a read failed, keep the last answer; a write was
 *   refused, nothing saved;
 * - 502 `Saved`: the write saved, then its answer's read failed: read the
 *   series again, don't take the write back;
 * - 400 `UsernameMismatch`: Delete account's typed username isn't the
 *   member's ("That isn't your username"), nothing was deleted;
 * - 409 `UsernameTaken`: a profile save's new username is someone else's,
 *   nothing was saved;
 * - 400 `PasskeyNotVerified`: the new passkey didn't check out, or its
 *   challenge was used or expired: start the add again;
 * - 409 `PasskeyAlreadyAdded`: the passkey is on an account already;
 * - 409 `PasskeyLimit`: the account has its ten passkeys;
 * - 403 `ReauthRequired`: adding a passkey wants a recent sign-in (ten
 *   minutes): ask the member to sign in again, then add.
 */
export const AppErrorSchema = v.strictObject({
  error: v.picklist([
    'AccountGone',
    'Failed',
    'IntegrityRefused',
    'IntegrityRequired',
    'InvalidRequest',
    'NotFound',
    'PasskeyAlreadyAdded',
    'PasskeyLimit',
    'PasskeyNotVerified',
    'ReauthRequired',
    'Saved',
    'Unauthorized',
    'Unavailable',
    'UpgradeRequired',
    'UsernameMismatch',
    'UsernameTaken',
  ]),
});

export type AppError = v.InferOutput<typeof AppErrorSchema>;
