import type { Passkey } from '@tvseri.es/schemas';

/**
 * Settings' passkeys in the stub, per viewer id: alex has two (one used,
 * one never), everyone else none. The stub keeps no keys and checks no
 * signatures (the API does): an add only has to answer the viewer's open
 * challenge. Lives as long as the stub process.
 */

export type StubPasskey = Passkey & Readonly<{ transports: string[] }>;

const b64url = (text: string) => Buffer.from(text).toString('base64url');

/** alex's two: the newest first, as the API lists them */
const ALEX: ReadonlyArray<StubPasskey> = [
  {
    createdAt: '2026-11-03T09:00:00.000Z',
    id: b64url('stub-passkey-alex-mac'),
    lastUsedAt: null,
    name: 'Mac',
    transports: ['hybrid', 'internal'],
  },
  {
    createdAt: '2026-10-03T18:20:00.000Z',
    id: b64url('stub-passkey-alex-iphone'),
    lastUsedAt: '2026-11-11T08:15:00.000Z',
    name: 'iPhone',
    transports: ['hybrid', 'internal'],
  },
];

const ALEX_ID = '01STUBALEX0000000000000000';

const byViewer = new Map<string, StubPasskey[]>();
const challenges = new Map<string, string>();

/** The viewer's passkeys, newest first (seeded on first use) */
export const passkeysOf = (viewerId: string): StubPasskey[] => {
  let list = byViewer.get(viewerId);
  if (!list) {
    list = viewerId === ALEX_ID ? [...ALEX] : [];
    byViewer.set(viewerId, list);
  }
  return list;
};

export const setPasskeys = (
  viewerId: string,
  list: ReadonlyArray<StubPasskey>,
): void => {
  byViewer.set(viewerId, [...list]);
};

/** Every viewer back to the seeds, no challenge open (tests) */
export const resetPasskeys = (): void => {
  byViewer.clear();
  challenges.clear();
};

/** Whose passkey this credential is, if anyone's */
export const ownerOfPasskey = (credentialId: string): string | undefined => {
  // the seeded ones count before anyone has read them
  passkeysOf(ALEX_ID);
  return [...byViewer].find(([, list]) =>
    list.some((p) => p.id === credentialId),
  )?.[0];
};

/**
 * An add's challenge: the same per viewer every time, so the answers the
 * app's contract keeps don't change from run to run
 */
export const openChallenge = (viewerId: string): string => {
  const challenge = b64url(`stub-passkey-challenge-${viewerId}`);
  challenges.set(viewerId, challenge);
  return challenge;
};

/** Used once, as the API's: true when it was the viewer's open challenge */
export const takeChallenge = (viewerId: string, challenge: string): boolean => {
  const open = challenges.get(viewerId);
  challenges.delete(viewerId);
  return open !== undefined && open === challenge;
};
