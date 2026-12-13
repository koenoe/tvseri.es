import { describe, expect, it } from 'vitest';

import {
  offersPasskey,
  passkeyDeviceName,
  passkeyOrigins,
  passkeySummaries,
  readStoredPasskeys,
  storedPasskeyItem,
} from './index';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';
const PIXEL =
  'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

describe('passkeyDeviceName', () => {
  it('names a passkey after the device the browser runs on', () => {
    expect(passkeyDeviceName(IPHONE)).toBe('iPhone');
    expect(passkeyDeviceName(MAC)).toBe('Mac');
    expect(passkeyDeviceName(PIXEL)).toBe('Android phone');
    expect(passkeyDeviceName(WINDOWS)).toBe('Windows PC');
  });

  it('falls back to "Passkey" when the browser says nothing useful', () => {
    expect(passkeyDeviceName(undefined)).toBe('Passkey');
    expect(passkeyDeviceName('curl/8.7.1')).toBe('Passkey');
  });
});

describe('passkeyOrigins', () => {
  it('names www, auth and the bare domain (the iOS app) on a stage', () => {
    expect(passkeyOrigins('tvseri.es')).toEqual({
      app: 'https://tvseri.es',
      auth: 'https://auth.tvseri.es',
      site: 'https://www.tvseri.es',
    });
  });
});

describe('stored passkeys', () => {
  const stored = {
    backedUp: true,
    counter: 0,
    createdAt: '2026-12-01T10:00:00.000Z',
    deviceType: 'multiDevice' as const,
    name: 'iPhone',
    publicKey: new Uint8Array([1, 2, 3]),
    transports: ['internal', 'hybrid'],
  };

  it('reads back what it wrote, transports from a DynamoDB set too', () => {
    const item = storedPasskeyItem(stored);
    const read = readStoredPasskeys({
      a: item,
      b: { ...item, transports: new Set(['usb']) },
    });
    expect(read.get('a')).toEqual(stored);
    expect(read.get('b')?.transports).toEqual(['usb']);
  });

  it('leaves out an entry that is not a whole passkey', () => {
    const read = readStoredPasskeys({
      broken: { name: 'x' },
      good: storedPasskeyItem(stored),
    });
    expect([...read.keys()]).toEqual(['good']);
    expect(readStoredPasskeys(undefined).size).toBe(0);
  });

  it('lists the newest first, without the key', () => {
    const read = readStoredPasskeys({
      new: storedPasskeyItem({
        ...stored,
        createdAt: '2026-12-02T10:00:00.000Z',
        lastUsedAt: '2026-12-03T10:00:00.000Z',
        name: 'Mac',
      }),
      old: storedPasskeyItem(stored),
    });
    expect(passkeySummaries(read)).toEqual([
      {
        createdAt: '2026-12-02T10:00:00.000Z',
        id: 'new',
        lastUsedAt: '2026-12-03T10:00:00.000Z',
        name: 'Mac',
      },
      {
        createdAt: '2026-12-01T10:00:00.000Z',
        id: 'old',
        lastUsedAt: null,
        name: 'iPhone',
      },
    ]);
  });
});

describe('offersPasskey', () => {
  const now = Date.parse('2026-12-13T12:00:00.000Z');

  it('offers one to an account made in the last day that has none', () => {
    expect(
      offersPasskey({ count: 0, createdAt: '2026-12-13T11:00:00.000Z', now }),
    ).toBe(true);
  });

  it('never to an older account, one with a passkey, or one without a date', () => {
    expect(
      offersPasskey({ count: 0, createdAt: '2026-12-12T12:00:00.000Z', now }),
    ).toBe(false);
    expect(
      offersPasskey({ count: 1, createdAt: '2026-12-13T11:00:00.000Z', now }),
    ).toBe(false);
    expect(offersPasskey({ count: 0, createdAt: undefined, now })).toBe(false);
  });
});
