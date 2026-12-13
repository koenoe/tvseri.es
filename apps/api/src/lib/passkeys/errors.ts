/** The member's passkey answer doesn't hold: a 400 */
export class PasskeyRefused extends Error {
  override name = 'PasskeyRefused';
}

/** The passkey is on an account already, or the account has its fill: a 409 */
export class PasskeyConflict extends Error {
  override name = 'PasskeyConflict';
}

/** No such passkey on this account: a 404 */
export class PasskeyNotFound extends Error {
  override name = 'PasskeyNotFound';
}
