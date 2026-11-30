import { readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SESSION_COOKIE_OPTIONS } from './cookies';
import { encryptToken } from './crypto';
import { createRefresher } from './refresh';
import { resolveSession } from './session';

/**
 * The web's session timings only work inside the issuer's token lifetimes
 * (`ttl` in apps/auth/src/index.ts, which can't be imported: it reads SST
 * resources on load). Each web timing is measured through its module, each
 * issuer lifetime read from its source, for every stage.
 */

const ISSUER = readFileSync(
  path.join(import.meta.dirname, '../../../auth/src/index.ts'),
  'utf8',
);

type Ttl = Readonly<{ access: number; refresh: number; reuse: number }>;

/** Each `ttl` branch's `{ access, refresh, reuse }`, products evaluated */
function issuerTtls(): ReadonlyArray<Ttl> {
  const block = /const ttl =([\s\S]*?);\n/.exec(ISSUER)?.[1] ?? '';
  const seconds = (key: string) =>
    [...block.matchAll(new RegExp(`${key}: ([\\d* ]+),`, 'g'))].map(
      ([, product = '']) =>
        product
          .split('*')
          .map((factor) => Number(factor.trim()))
          .reduce((a, b) => a * b, 1),
    );
  const access = seconds('access');
  const refresh = seconds('refresh');
  const reuse = seconds('reuse');
  return access.map((value, i) => ({
    access: value,
    refresh: refresh[i] ?? Number.NaN,
    reuse: reuse[i] ?? Number.NaN,
  }));
}

const NOW_MS = 1_800_000_000_000;

/** The longest gap after a verdict in which the refresher reuses it */
async function rememberMs(): Promise<number> {
  for (const gap of [29_999, 30_000, 30_001, 60_000, 300_000]) {
    const clock = { ms: NOW_MS };
    const refresh = vi.fn(async () => ({
      err: false as const,
      tokens: { access: 'a', expiresIn: 3600, refresh: 'r' },
    }));
    const refresher = createRefresher({ now: () => clock.ms, refresh });
    await refresher('t');
    clock.ms += gap;
    await refresher('t');
    if (refresh.mock.calls.length === 2) {
      return gap - 1;
    }
  }
  return Number.POSITIVE_INFINITY;
}

/** The most seconds left at which the proxy refreshes */
async function refreshThreshold(): Promise<number> {
  for (let left = 120; left >= 0; left--) {
    const refresh = vi.fn(async () => ({ kind: 'rejected' as const }));
    await resolveSession(
      await encryptToken({
        accessToken: 'a',
        expiresAt: NOW_MS / 1000 + left,
        refreshToken: 'r',
      }),
      { context: 'Proxy', mode: 'refresh' },
      { now: () => NOW_MS, refresh },
    );
    if (refresh.mock.calls.length > 0) {
      return left;
    }
  }
  return -1;
}

describe('web session timings against the issuer’s token lifetimes (auth-8)', () => {
  beforeEach(() => {
    vi.stubEnv('SECRET_KEY', 'test-secret');
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  const ttls = issuerTtls();

  it('reads a ttl for every stage', () => {
    expect(ttls).toHaveLength(2);
    for (const ttl of ttls) {
      expect(Object.values(ttl).every(Number.isFinite)).toBe(true);
    }
  });

  it('remembers a refresh verdict for less than the issuer’s reuse window', async () => {
    const remembered = await rememberMs();
    expect(remembered).toBe(30_000);
    for (const { reuse } of ttls) {
      expect(remembered).toBeLessThan(reuse * 1000);
    }
  });

  it('refreshes well before an access token can expire', async () => {
    const threshold = await refreshThreshold();
    expect(threshold).toBe(60);
    for (const { access } of ttls) {
      expect(threshold).toBeLessThan(access);
    }
  });

  it('keeps the session cookie at least as long as a refresh token lives', () => {
    for (const { refresh } of ttls) {
      expect(SESSION_COOKIE_OPTIONS.maxAge).toBeGreaterThanOrEqual(refresh);
    }
  });
});
