/// <reference types="node" />
import {
  createHash,
  createPrivateKey,
  generateKeyPairSync,
  type KeyObject,
  randomBytes,
  sign,
} from 'node:crypto';

/**
 * A software passkey for tests: an ES256 (P-256) authenticator that answers
 * the options our servers send the way a browser and a platform
 * authenticator would, so the auth service's and the API's tests run whole
 * ceremonies, and replay, counter, origin and RP ID cases SimpleWebAuthn's
 * own fixtures can't cover. Never in an app's bundle: its package export is
 * imported by tests only.
 */

const b64url = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url');

const sha256 = (data: Uint8Array | string) =>
  new Uint8Array(createHash('sha256').update(data).digest());

const concat = (...parts: readonly Uint8Array[]) =>
  new Uint8Array(Buffer.concat(parts));

// The few CBOR shapes WebAuthn needs (RFC 8949): small ints, byte and text
// strings, and maps
const cborHead = (major: number, length: number) => {
  if (length < 24) {
    return new Uint8Array([(major << 5) | length]);
  }
  if (length < 256) {
    return new Uint8Array([(major << 5) | 24, length]);
  }
  return new Uint8Array([(major << 5) | 25, length >> 8, length & 0xff]);
};

type Cbor = number | string | Uint8Array | ReadonlyArray<readonly [Cbor, Cbor]>;

const cbor = (value: Cbor): Uint8Array => {
  if (typeof value === 'number') {
    return value >= 0 ? cborHead(0, value) : cborHead(1, -1 - value);
  }
  if (typeof value === 'string') {
    const bytes = new TextEncoder().encode(value);
    return concat(cborHead(3, bytes.length), bytes);
  }
  if (value instanceof Uint8Array) {
    return concat(cborHead(2, value.length), value);
  }
  return concat(
    cborHead(5, value.length),
    ...value.flatMap(([key, entry]) => [cbor(key), cbor(entry)]),
  );
};

const FLAG_UP = 0x01;
const FLAG_UV = 0x04;
const FLAG_BE = 0x08;
const FLAG_BS = 0x10;
const FLAG_AT = 0x40;

const counterBytes = (counter: number) => {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(counter);
  return new Uint8Array(bytes);
};

type Options = Readonly<{
  /** The page's origin, as the browser puts it in `clientDataJSON` */
  origin: string;
  /** The RP ID the authenticator hashes (the options' unless overridden) */
  rpId?: string;
}>;

export type TestAuthenticator = ReturnType<typeof createTestAuthenticator>;

/**
 * One passkey. `register` answers creation options; `assert` answers
 * request options (both as the JSON our servers send), signing with a
 * counter that starts at `counter` and goes up by one per assertion unless
 * `synced` (a synced passkey reports 0 forever).
 */
export function createTestAuthenticator(
  options: Readonly<{
    counter?: number;
    synced?: boolean;
    /** No user verification (a security key without its PIN) */
    unverified?: boolean;
  }> = {},
) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });
  const credentialId = new Uint8Array(randomBytes(32));
  const id = b64url(credentialId);
  let counter = options.counter ?? 0;
  let userHandle: string | undefined;

  const jwk = publicKey.export({ format: 'jwk' });
  const coseKey = cbor([
    [1, 2],
    [3, -7],
    [-1, 1],
    [-2, new Uint8Array(Buffer.from(jwk.x ?? '', 'base64url'))],
    [-3, new Uint8Array(Buffer.from(jwk.y ?? '', 'base64url'))],
  ]);

  const flags = (attested: boolean) =>
    (attested ? FLAG_AT : 0) |
    FLAG_UP |
    (options.unverified ? 0 : FLAG_UV) |
    (options.synced ? FLAG_BE | FLAG_BS : 0);

  const clientData = (
    type: 'webauthn.create' | 'webauthn.get',
    challenge: string,
    origin: string,
  ) =>
    new TextEncoder().encode(
      JSON.stringify({ challenge, crossOrigin: false, origin, type }),
    );

  return {
    /** Answers `navigator.credentials.get()` with these options */
    assert(
      request: Readonly<{ challenge: string; rpId?: string }>,
      at: Options & Readonly<{ userHandle?: string | null }>,
    ) {
      const rpId = at.rpId ?? request.rpId ?? '';
      if (!options.synced) {
        counter += 1;
      }
      const authData = concat(
        sha256(rpId),
        new Uint8Array([flags(false)]),
        counterBytes(options.synced ? 0 : counter),
      );
      const clientDataJSON = clientData(
        'webauthn.get',
        request.challenge,
        at.origin,
      );
      const signature = sign(
        'sha256',
        concat(authData, sha256(clientDataJSON)),
        createPrivateKey(privateKey.export({ format: 'pem', type: 'pkcs8' })),
      );
      const handle = at.userHandle === undefined ? userHandle : at.userHandle;
      return {
        authenticatorAttachment: 'platform' as const,
        clientExtensionResults: {},
        id,
        rawId: id,
        response: {
          authenticatorData: b64url(authData),
          clientDataJSON: b64url(clientDataJSON),
          signature: b64url(new Uint8Array(signature)),
          ...(handle ? { userHandle: handle } : {}),
        },
        type: 'public-key' as const,
      };
    },
    /** The credential id, base64url */
    id,
    /** For Playwright's virtual authenticator: the key as PKCS#8, base64 */
    privateKeyPkcs8: (privateKey as KeyObject)
      .export({ format: 'der', type: 'pkcs8' })
      .toString('base64'),
    /** The COSE public key a server stores */
    publicKey: coseKey,

    /** Answers `navigator.credentials.create()` with these options */
    register(
      creation: Readonly<{
        challenge: string;
        rp: Readonly<{ id?: string }>;
        user: Readonly<{ id: string }>;
      }>,
      at: Options,
    ) {
      const rpId = at.rpId ?? creation.rp.id ?? '';
      userHandle = creation.user.id;
      const authData = concat(
        sha256(rpId),
        new Uint8Array([flags(true)]),
        counterBytes(counter),
        new Uint8Array(16), // AAGUID: none
        new Uint8Array([credentialId.length >> 8, credentialId.length & 0xff]),
        credentialId,
        coseKey,
      );
      const attestationObject = cbor([
        ['fmt', 'none'],
        ['attStmt', []],
        ['authData', authData],
      ]);
      return {
        authenticatorAttachment: 'platform' as const,
        clientExtensionResults: {},
        id,
        rawId: id,
        response: {
          attestationObject: b64url(attestationObject),
          clientDataJSON: b64url(
            clientData('webauthn.create', creation.challenge, at.origin),
          ),
          transports: ['hybrid', 'internal'],
        },
        type: 'public-key' as const,
      };
    },
  };
}
