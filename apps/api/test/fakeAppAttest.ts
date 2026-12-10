import {
  createHash,
  createSign,
  generateKeyPairSync,
  type KeyObject,
} from 'node:crypto';

import { encode } from 'cbor2';

/**
 * A stand-in for the device's Secure Enclave key: assertions are made the
 * way `DCAppAttestService.generateAssertion` makes them (attestations can
 * only come from Apple, so those tests use real ones, test/fixtures).
 */
export type DeviceKey = Readonly<{ privateKey: KeyObject; publicKey: string }>;

export const newDeviceKey = (): DeviceKey => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });
  return {
    privateKey,
    publicKey: publicKey.export({ format: 'pem', type: 'spki' }).toString(),
  };
};

const sha256 = (data: Uint8Array | string) =>
  createHash('sha256').update(data).digest();

/**
 * CBOR `{ signature, authenticatorData }`: the authenticator data is the
 * App ID's hash, a flags byte and the big-endian counter; the signature is
 * ECDSA P-256 / SHA-256 over SHA-256(authenticatorData ‖ SHA-256(challenge))
 */
export const assertionFor = (
  key: DeviceKey,
  {
    appId,
    challenge,
    counter,
  }: Readonly<{ appId: string; challenge: string; counter: number }>,
): Uint8Array => {
  const counterBytes = Buffer.alloc(4);
  counterBytes.writeUInt32BE(counter);
  const authenticatorData = Buffer.concat([
    sha256(appId),
    Buffer.from([0x40]),
    counterBytes,
  ]);
  const nonce = sha256(Buffer.concat([authenticatorData, sha256(challenge)]));
  const signature = createSign('SHA256').update(nonce).sign(key.privateKey);
  return encode({
    authenticatorData: new Uint8Array(authenticatorData),
    signature: new Uint8Array(signature),
  });
};
