import { afterEach, describe, expect, it, vi } from 'vitest';

import { secretFromCookies } from '@/lib/connections/jar';

import { netflixReader } from './reader';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

const SECRET = secretFromCookies([
  {
    domain: '.netflix.com',
    expiresDate: null,
    httpOnly: true,
    name: 'NetflixId',
    path: '/',
    sameSite: null,
    secure: true,
    value: 'session-value',
  },
]);

const RENEWAL = 'NetflixId=renewed; Domain=.netflix.com; Path=/';

/** /browse with the profile on screen, renewing the session cookie on the way */
const browse = (userGuid: string | null) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          `<script>netflix = {"BUILD_IDENTIFIER":"v1"${userGuid ? `,"userGuid":"${userGuid}"` : ''}};</script>`,
          { headers: { 'content-type': 'text/html', 'set-cookie': RENEWAL } },
        ),
    ),
  );

describe('netflixReader.open', () => {
  it('stops on another profile than the linked one, keeping what /browse renewed', async () => {
    browse('BETHGUID0000000002');
    const opened = await netflixReader.open(SECRET, 'KOENGUID0000000001');
    expect(opened).toMatchObject({ ok: false, reason: 'profile-changed' });
    expect('secret' in opened && opened.secret).toContain('renewed');
  });

  it('keeps what /browse renewed when the page changed', async () => {
    browse(null);
    const opened = await netflixReader.open(SECRET, 'KOENGUID0000000001');
    expect(opened).toMatchObject({ ok: false, reason: 'changed' });
    expect('secret' in opened && opened.secret).toContain('renewed');
  });

  it('opens on the linked profile', async () => {
    browse('KOENGUID0000000001');
    expect((await netflixReader.open(SECRET, 'KOENGUID0000000001')).ok).toBe(
      true,
    );
  });
});
