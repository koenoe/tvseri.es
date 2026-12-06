/**
 * The App Review demo sign-in: Apple's reviewer can't read our sign-in
 * email, so one address gets a fixed code (given to Apple in App Store
 * Connect's review notes) instead of a sent one. Only in production, only
 * for that address and only for the iOS app's sign-in; nothing is mailed
 * for it, and every try and send cap still applies. A code that isn't
 * exactly 6 digits (the secret's placeholder, an empty value) turns it off.
 */
export const createReviewCode = ({
  address,
  code,
  production,
}: Readonly<{
  address: string;
  code: string;
  production: boolean;
}>) => {
  const enabled = production && /^\d{6}$/.test(code);
  const reviewAddress = address.trim().toLowerCase();

  return (
    claims: Readonly<Record<string, string>>,
    clientID: string | undefined,
  ): string | undefined =>
    enabled &&
    clientID === 'ios' &&
    (claims.email ?? '').trim().toLowerCase() === reviewAddress
      ? code
      : undefined;
};
