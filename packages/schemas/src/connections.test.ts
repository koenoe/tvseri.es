import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { syncTagPrefix } from './connection-service';
import {
  ConnectionCookieSchema,
  ConnectionLinkRequestSchema,
  LinkCodeRequestSchema,
  UnresolvedKeySchema,
} from './connections';
import { isSyncTag } from './watch-source';

const ID = '0b9c1f9e-2f4b-4c3a-9a51-3f6f5d0c7e21';

describe('sync tags', () => {
  it('names the service', () => {
    expect(syncTagPrefix('netflix')).toBe('netflix-sync:');
  });

  it('accepts every connected service’s tag around a uuid', () => {
    for (const service of [
      'netflix',
      'bbc',
      'prime',
      'appletv',
      'hbomax',
      'disney',
      'paramount',
    ]) {
      expect(isSyncTag(`${service}-sync:${ID}`), service).toBe(true);
    }
  });

  it('refuses an unknown service, a bare prefix and a tag without a uuid', () => {
    expect(isSyncTag(`plex-sync:${ID}`)).toBe(false);
    expect(isSyncTag('netflix-sync:')).toBe(false);
    expect(isSyncTag('netflix-sync:42')).toBe(false);
    expect(isSyncTag(ID)).toBe(false);
  });
});

describe('UnresolvedKeySchema', () => {
  it('takes a service’s own ids, numeric or not', () => {
    for (const key of ['81234567', 'p0abc12x', 'b00-x_1']) {
      expect(v.is(UnresolvedKeySchema, key)).toBe(true);
    }
  });

  it('refuses what would break the stored key or the cursor', () => {
    for (const key of ['', 'a#b', 'a/b', 'a b', 'x'.repeat(65)]) {
      expect(v.is(UnresolvedKeySchema, key)).toBe(false);
    }
  });
});

describe('ConnectionLinkRequestSchema', () => {
  const cookie = (name: string, value: string) => ({
    domain: '.netflix.com',
    expiresDate: null,
    httpOnly: true,
    name,
    path: '/',
    sameSite: 'lax',
    secure: true,
    value,
  });
  const link = (...cookies: ReturnType<typeof cookie>[]) => ({
    code: '4829',
    cookies,
  });

  it('takes cookies as RFC 6265 writes them, quoted values too', () => {
    expect(
      v.is(
        ConnectionLinkRequestSchema,
        link(
          cookie('NetflixId', 'v%3D3%26ct%3DBgjHlOvcAx'),
          cookie('session-token', 'a+b/c=='),
          cookie('quoted', '"abc"'),
          cookie('empty', ''),
        ),
      ),
    ).toBe(true);
  });

  it('drops a cookie a header could not carry, and keeps the rest of the link', () => {
    for (const bad of [
      cookie('a b', 'x'),
      cookie('a;b', 'x'),
      cookie('', 'x'),
      cookie('ok', 'line\r\nx-injected: 1'),
      cookie('ok', 'semi;colon'),
      cookie('ok', 'café'),
      cookie('ok', 'back\\slash'),
    ]) {
      const parsed = v.parse(
        ConnectionLinkRequestSchema,
        link(cookie('NetflixId', 'v%3D1'), bad),
      );
      expect(
        parsed.cookies.map(({ name }) => name),
        `${bad.name}=${bad.value}`,
      ).toEqual(['NetflixId']);
    }
  });

  it('takes a user agent in printable ASCII only', () => {
    expect(
      v.is(ConnectionLinkRequestSchema, {
        ...link(),
        userAgent: 'Mozilla/5.0 (Macintosh) Chrome/142.0.0.0 Safari/537.36',
      }),
    ).toBe(true);
    for (const userAgent of ['Mozilla\r\nx: 1', 'Navigateur é', '']) {
      expect(v.is(ConnectionLinkRequestSchema, { ...link(), userAgent })).toBe(
        false,
      );
    }
  });

  // Disney+ keeps its sign-in in the site's own storage, not in cookies.
  // The extension renews it in the site's tab and sends only the access
  // token it got, with what the renewal said about the session. Its expiry
  // is the token's own: the server reads it, never the browser's clock
  it('takes a session read from the site’s storage beside an empty jar', () => {
    const storage = {
      accessToken: `eyJ${'a'.repeat(3000)}`,
      country: 'GB',
      kids: false,
      profileId: 'f0e1d2c3-b4a5-4697-8879-6a5b4c3d2e1f',
    };
    expect(
      v.parse(ConnectionLinkRequestSchema, { ...link(), storage }),
    ).toEqual({ ...link(), storage });
  });

  it('takes a storage session whose renewal named no country', () => {
    const storage = {
      accessToken: 'eyJabc',
      country: null,
      kids: false,
      profileId: 'p-1',
    };
    expect(v.is(ConnectionLinkRequestSchema, { ...link(), storage })).toBe(
      true,
    );
  });

  it('refuses a storage session that is empty, oversized, odd or would split a header', () => {
    const good = {
      accessToken: 'eyJabc',
      country: 'GB',
      kids: false,
      profileId: 'p-1',
    };
    for (const storage of [
      { ...good, accessToken: '' },
      { ...good, profileId: '' },
      { ...good, accessToken: 'a'.repeat(16_385) },
      { ...good, accessToken: 'eyJ\r\nx: 1' },
      { ...good, profileId: 'p'.repeat(129) },
      { ...good, country: 'gb' },
      { ...good, country: 'GBR' },
      // What 0.5.3 and before sent: a refresh token the server can't use
      { profileId: 'p-1', refreshToken: 'eyJabc' },
    ]) {
      expect(v.is(ConnectionLinkRequestSchema, { ...link(), storage })).toBe(
        false,
      );
    }
  });

  // The extension's renewal failed: it says why, sending no session
  it('takes why the browser had no session to send, and nothing else as one', () => {
    for (const failed of [
      'no-profile',
      'signed-out',
      'site-not-loaded',
      'test-read-failed',
    ]) {
      expect(v.is(ConnectionLinkRequestSchema, { ...link(), failed })).toBe(
        true,
      );
    }
    expect(
      v.is(ConnectionLinkRequestSchema, { ...link(), failed: 'Bearer eyJ…' }),
    ).toBe(false);
  });

  it('leaves a stored jar’s cookies as they are (a service may renew one oddly)', () => {
    expect(v.is(ConnectionCookieSchema, cookie('odd', 'a b,c'))).toBe(true);
  });
});

describe('LinkCodeRequestSchema', () => {
  // How far back is a day that has started: never one to come
  it('refuses a sync from a day in the future', () => {
    expect(
      v.is(LinkCodeRequestSchema, {
        service: 'disney',
        sync: { since: Date.now() + 86_400_000 },
      }),
    ).toBe(false);
  });

  it('mints a code for a service', () => {
    expect(v.is(LinkCodeRequestSchema, { service: 'netflix' })).toBe(true);
  });

  // A manual service's Sync now: the link that code makes runs the sync,
  // from the first sync's How far back
  it('mints a code that also asks for a sync, from a day or from the start', () => {
    for (const sync of [{ since: 1_764_547_200_000 }, { since: null }]) {
      expect(v.is(LinkCodeRequestSchema, { service: 'disney', sync })).toBe(
        true,
      );
    }
    for (const sync of [{ since: -1 }, { since: 1.5 }, {}, true]) {
      expect(v.is(LinkCodeRequestSchema, { service: 'disney', sync })).toBe(
        false,
      );
    }
  });
});
