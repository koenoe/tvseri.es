/**
 * Apple's answer can't sign anyone in (a token for another app or person,
 * expired, a wrong nonce, a refused code, no address for a new account):
 * the person is told, nothing is kept
 */
export class AppleRefused extends Error {
  override name = 'AppleRefused';
}

/**
 * Apple couldn't be asked (down, slow, or our client secret refused): the
 * person may try again, and nothing is kept
 */
export class AppleUnavailable extends Error {
  override name = 'AppleUnavailable';
}
