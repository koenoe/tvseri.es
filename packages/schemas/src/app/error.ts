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
 * - 409 `SyncRunning`: a manual-sync service's Sync now found a run of it
 *   already going, which is what was asked for;
 * - 429 `SyncTooSoon`: the same, within ten minutes of its last full sync
 *   (`retryAt`: when it may), nothing was started.
 */
export const AppErrorSchema = v.strictObject({
  error: v.picklist([
    'AccountGone',
    'Failed',
    'IntegrityRefused',
    'IntegrityRequired',
    'InvalidRequest',
    'NotFound',
    'Saved',
    'Unauthorized',
    'Unavailable',
    'UpgradeRequired',
    'UsernameMismatch',
    'UsernameTaken',
    'SyncRunning',
    'SyncTooSoon',
  ]),
  /** Epoch ms; `SyncTooSoon` alone sends it */
  retryAt: v.optional(v.number()),
});

export type AppError = v.InferOutput<typeof AppErrorSchema>;
