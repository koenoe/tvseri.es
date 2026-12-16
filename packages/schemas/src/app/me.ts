import * as v from 'valibot';

import { CountryCodeSchema } from '../user';

/**
 * `GET /api/app/me`: the signed-in member, for the app's launch and
 * Settings. Strict, like every app answer: the server's own tests fail on a
 * key the schema doesn't name, while the app ignores keys it doesn't know,
 * so fields are only ever added.
 */
export const AppMeSchema = v.strictObject({
  /**
   * When the account was made (ISO 8601). The welcome after the sign-in
   * that made it follows the web's rule, `isFirstSignIn`
   * (`contract/rules/first-sign-in`): this is no earlier than a minute
   * before the app started that sign-in
   */
  createdAt: v.string(),
  email: v.nullable(v.string()),
  id: v.string(),
  name: v.nullable(v.string()),
  /** Services and dates follow it: the saved country, else the request's geo country, else US */
  region: CountryCodeSchema,
  username: v.string(),
  /**
   * The welcome was shown (`welcomeSeenAt`). After a first sign-in the app
   * opens it only while this is false, so a welcome seen on the web never
   * opens again in the app
   */
  welcomeSeen: v.boolean(),
});

export type AppMe = v.InferOutput<typeof AppMeSchema>;

/**
 * `DELETE /api/app/me` (`{ confirm: <the typed username> }`, as the web's
 * delete dialog): the account is queued for deletion; the app ends its
 * session next
 */
export const AppMeDeletedSchema = v.strictObject({
  deleted: v.literal(true),
});

export type AppMeDeleted = v.InferOutput<typeof AppMeDeletedSchema>;
