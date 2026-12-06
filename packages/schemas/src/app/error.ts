import * as v from 'valibot';

/**
 * What a failed `/api/app/*` answer says, by status:
 * - 401 `Unauthorized`: refresh the token and ask again;
 * - 401 `AccountGone`: the account is deleted, sign out;
 * - 426 `UpgradeRequired`: the build is under the minimum, show Update;
 * - 503 `Unavailable`: the token couldn't be checked, ask again after
 *   `Retry-After`, keep the session;
 * - 502 `Failed`: a read failed, keep the last answer.
 */
export const AppErrorSchema = v.strictObject({
  error: v.picklist([
    'AccountGone',
    'Failed',
    'Unauthorized',
    'Unavailable',
    'UpgradeRequired',
  ]),
});

export type AppError = v.InferOutput<typeof AppErrorSchema>;
