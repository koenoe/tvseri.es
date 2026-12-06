/** `<address>:<6 digits>`: one value, so the address stays out of git too */
const VALUE = /^([^:\s]+@[^:\s]+):(\d{6})$/;

/**
 * The App Review demo sign-in: the review notes invite Apple's reviewers to
 * sign in with their own email, and offer this address as the fallback that
 * opens an account with data in it. They can't open the inbox a code for it
 * is sent to, so it gets a fixed code (in App Store Connect's review notes)
 * instead of a sent one. Only in production, only for that address and
 * only for the iOS app's sign-in; nothing is mailed for it, and every try
 * and send cap still applies (the provider compares the code in constant
 * time). A website sign-in with the address is an ordinary one: a random
 * code mailed to it.
 *
 * Both come from one secret (`AppReviewCode`), `<address>:<6 digits>`. The
 * address is private because the try caps count per address across
 * clients: anyone who knew it could spend its tries for the day from the
 * website. Any other value (the placeholder `off`, empty) turns it off.
 */
export const createReviewCode = ({
  production,
  value,
}: Readonly<{
  production: boolean;
  value: string;
}>) => {
  const match = production ? VALUE.exec(value) : null;
  const reviewAddress = match?.[1]?.toLowerCase();
  const code = match?.[2];

  return (
    claims: Readonly<Record<string, string>>,
    clientID: string | undefined,
  ): string | undefined =>
    code &&
    clientID === 'ios' &&
    (claims.email ?? '').trim().toLowerCase() === reviewAddress
      ? code
      : undefined;
};
