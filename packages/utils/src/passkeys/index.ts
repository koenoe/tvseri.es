/**
 * Passkeys (WebAuthn), shared by the auth service (sign-in) and the API
 * (adding, renaming and removing them in Settings). One relying party per
 * stage: its registrable domain (`tvseri.es`, `<stage>.dev.tvseri.es`), so a
 * passkey made on www signs in on auth and in the app.
 */

/** The name a passkey manager shows beside the account */
export const PASSKEY_RP_NAME = 'tvseri.es';

/** Passkeys per account: plenty for every device, and one small item */
export const PASSKEY_LIMIT = 10;

/**
 * The key types a new passkey may use (COSE ids): Ed25519, P-256 (Apple's
 * and most platforms') and RSA. Pinned rather than SimpleWebAuthn's default,
 * which adds an experimental post-quantum type on runtimes that have one.
 */
export const PASSKEY_ALGORITHMS: readonly number[] = [-8, -7, -257];

/** How long a ceremony's challenge works, in seconds */
export const PASSKEY_CHALLENGE_TTL = 300;

/**
 * Where a passkey ceremony may run on a stage: Settings on www, the sign-in
 * pages on auth, and the iOS app, whose platform authenticator reports
 * `https://<rp id>` as the origin.
 */
export const passkeyOrigins = (domain: string) =>
  ({
    app: `https://${domain}`,
    auth: `https://auth.${domain}`,
    site: `https://www.${domain}`,
  }) as const;

export type PasskeyDeviceType = 'multiDevice' | 'singleDevice';

/** One passkey as the Users table keeps it (`passkeysKey(userId)`) */
export type StoredPasskey = Readonly<{
  /** COSE public key */
  publicKey: Uint8Array;
  /** The authenticator's signature counter (0 forever for synced passkeys) */
  counter: number;
  transports: readonly string[];
  /** The device it was added on ("iPhone"), renamed by the member */
  name: string;
  createdAt: string;
  lastUsedAt?: string;
  deviceType: PasskeyDeviceType;
  /** Synced to the member's other devices (iCloud Keychain and the like) */
  backedUp: boolean;
}>;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toBytes = (value: unknown): Uint8Array | undefined => {
  if (value instanceof Uint8Array) {
    // A Buffer from the SDK becomes a plain view: WebAuthn libraries compare types
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  return undefined;
};

const readPasskey = (value: unknown): StoredPasskey | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }
  const publicKey = toBytes(value.publicKey);
  const { backedUp, counter, createdAt, deviceType, lastUsedAt, name } = value;
  if (
    !publicKey ||
    typeof counter !== 'number' ||
    typeof name !== 'string' ||
    typeof createdAt !== 'string'
  ) {
    return undefined;
  }
  // A string set comes back from DynamoDB as a Set
  const transports = [
    ...(value.transports instanceof Set || Array.isArray(value.transports)
      ? value.transports
      : []),
  ].filter((transport): transport is string => typeof transport === 'string');
  return {
    backedUp: backedUp === true,
    counter,
    createdAt,
    deviceType: deviceType === 'multiDevice' ? 'multiDevice' : 'singleDevice',
    name,
    publicKey,
    transports,
    ...(typeof lastUsedAt === 'string' && { lastUsedAt }),
  };
};

/**
 * The `credentials` map of a user's passkeys item, read from DynamoDB:
 * entries that aren't a whole passkey are left out.
 */
export function readStoredPasskeys(
  credentials: unknown,
): ReadonlyMap<string, StoredPasskey> {
  const passkeys = new Map<string, StoredPasskey>();
  if (!isRecord(credentials)) {
    return passkeys;
  }
  for (const [id, value] of Object.entries(credentials)) {
    const passkey = readPasskey(value);
    if (passkey) {
      passkeys.set(id, passkey);
    }
  }
  return passkeys;
}

/**
 * A stored passkey as DynamoDB takes it: transports as a list (an empty
 * string set is refused), no `lastUsedAt` until its first sign-in.
 */
export const storedPasskeyItem = (passkey: StoredPasskey) => ({
  backedUp: passkey.backedUp,
  counter: passkey.counter,
  createdAt: passkey.createdAt,
  deviceType: passkey.deviceType,
  name: passkey.name,
  publicKey: passkey.publicKey,
  transports: [...passkey.transports],
  ...(passkey.lastUsedAt && { lastUsedAt: passkey.lastUsedAt }),
});

/** What Settings lists for a passkey: never its key */
export type PasskeySummary = Readonly<{
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
}>;

/** Newest first: the one just added is at the top of the list */
export const passkeySummaries = (
  passkeys: ReadonlyMap<string, StoredPasskey>,
): PasskeySummary[] =>
  [...passkeys]
    .map(([id, passkey]) => ({
      createdAt: passkey.createdAt,
      id,
      lastUsedAt: passkey.lastUsedAt ?? null,
      name: passkey.name,
    }))
    .sort(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id),
    );

/** A passkey without a device to name it after */
export const DEFAULT_PASSKEY_NAME = 'Passkey';

const DEVICES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\biPhone\b/, 'iPhone'],
  [/\biPad\b/, 'iPad'],
  [/\bAndroid\b.*\bMobile\b/, 'Android phone'],
  [/\bAndroid\b/, 'Android tablet'],
  [/\bCrOS\b/, 'Chromebook'],
  // iPadOS asks for desktop sites as a Mac: a passkey made there is still
  // "Mac" to us, which the member can rename
  [/\bMacintosh\b/, 'Mac'],
  [/\bWindows\b/, 'Windows PC'],
  [/\bLinux\b/, 'Linux PC'],
];

/**
 * The name a passkey added on the web starts with: the device the browser
 * says it runs on ("iPhone", "Mac"). The app names its own (the device's
 * model); the member can rename either.
 */
export function passkeyDeviceName(
  userAgent: string | null | undefined,
): string {
  const agent = userAgent ?? '';
  return (
    DEVICES.find(([pattern]) => pattern.test(agent))?.[1] ??
    DEFAULT_PASSKEY_NAME
  );
}

/** How long after sign-up a new account is offered a passkey */
export const PASSKEY_OFFER_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * The quiet "Add a passkey" offer after sign-up: an account made in the
 * last day that has none yet. Each client shows it once per device (the
 * member's Not now is kept there).
 */
export const offersPasskey = (
  input: Readonly<{
    createdAt: string | undefined;
    count: number;
    now: number;
  }>,
): boolean => {
  const created = input.createdAt ? Date.parse(input.createdAt) : Number.NaN;
  return (
    input.count === 0 &&
    Number.isFinite(created) &&
    input.now - created < PASSKEY_OFFER_WINDOW_MS
  );
};
