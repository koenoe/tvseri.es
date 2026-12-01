import * as v from 'valibot';

/**
 * What the sync stores for Disney+: an access token the member's browser
 * minted at Sync now (the server can't renew one: Disney's token service
 * refuses data centres), its expiry, and what the renewal said of the
 * session (its country, the catalogue's market; whether the profile is a
 * kids one). One JSON string, sealed like every service's secret.
 */
const DisneyAccessSchema = v.object({
  accessToken: v.pipe(v.string(), v.minLength(1)),
  country: v.nullable(v.string()),
  /** Epoch ms */
  expiresAt: v.number(),
  kids: v.boolean(),
});
export type DisneyAccess = Readonly<v.InferOutput<typeof DisneyAccessSchema>>;

export const toSecret = ({
  accessToken,
  country,
  expiresAt,
  kids,
}: DisneyAccess): string =>
  JSON.stringify({ accessToken, country, expiresAt, kids });

/**
 * Null for anything else: a refresh token stored before manual sync, which
 * the server can no longer use
 */
export const fromSecret = (secret: string): DisneyAccess | null => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(secret);
  } catch {
    return null;
  }
  const access = v.safeParse(DisneyAccessSchema, parsed);
  return access.success ? access.output : null;
};
