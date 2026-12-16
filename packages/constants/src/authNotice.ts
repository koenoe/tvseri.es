/**
 * The notices the site can ask the sign-in page to show (`?notice=` on the
 * issuer's `/authorize`). Only these codes exist: the page renders fixed copy
 * for each and ignores anything else, so the URL can't put text on the page.
 */
const AUTH_NOTICES = [
  'account_deleting',
  'apple_cancelled',
  'apple_refused',
  'google_cancelled',
  'google_unverified',
] as const;

export type AuthNotice = (typeof AUTH_NOTICES)[number];

export const isAuthNotice = (value: unknown): value is AuthNotice =>
  typeof value === 'string' &&
  (AUTH_NOTICES as readonly string[]).includes(value);

/**
 * The issuer's `access_denied` description when a Google account has no
 * verified email; the site callback tells it apart from a cancel by this text.
 */
export const GOOGLE_UNVERIFIED_DESCRIPTION =
  'Your Google account has no verified email address';

/**
 * The issuer's `access_denied` description when Sign in with Apple can't
 * finish (Apple refused the code, or a new Apple ID shared no address)
 */
export const APPLE_REFUSED_DESCRIPTION = 'Sign in with Apple could not finish';

/**
 * The issuer's `access_denied` description for an account whose deletion
 * was asked for: its address finds it until the API's deletion is done
 */
export const ACCOUNT_DELETING_DESCRIPTION = 'This account is being deleted';

/**
 * Apple's own error when the person cancels at Apple: it reaches the
 * client's callback as it is
 */
const APPLE_CANCELLED = 'user_cancelled_authorize';

/**
 * The notice a client's callback restarts the sign-in with, for an error
 * the auth server sent back; none for any other error (the site's “Sign-in
 * broke” page)
 */
export const authNoticeFor = (
  error: string | null,
  description: string | null,
): AuthNotice | undefined => {
  if (error === APPLE_CANCELLED) {
    return 'apple_cancelled';
  }
  if (error !== 'access_denied') {
    return undefined;
  }
  if (description === GOOGLE_UNVERIFIED_DESCRIPTION) {
    return 'google_unverified';
  }
  if (description === ACCOUNT_DELETING_DESCRIPTION) {
    return 'account_deleting';
  }
  return description === APPLE_REFUSED_DESCRIPTION
    ? 'apple_refused'
    : 'google_cancelled';
};
