import { afterEach, describe, expect, it, vi } from 'vitest';

import { cookieJar } from '@/lib/connections/jar';

import { BBC_SITE } from './iplayer';
import { readActiveProfile } from './profile';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

const jar = () =>
  cookieJar(
    [
      {
        domain: '.bbc.co.uk',
        expiresDate: null,
        httpOnly: true,
        name: 'ckns_atkn',
        path: '/',
        sameSite: null,
        secure: true,
        value: 'session-value',
      },
    ],
    BBC_SITE,
  );

const PROFILES_URL = 'https://session.bbc.co.uk/session/profiles';
const EMAIL = 'someone@example.invalid';
const USERNAME = 'made-up-username';

/** `/session/profiles` as idcta reads it (research, 30 Nov 2026); values made up */
const profiles = (activeProfileId?: string) => ({
  ...(activeProfileId !== undefined && { activeProfileId }),
  permissions: { create: true, switch: true },
  profileAdmin: {
    credential: 'made-up-credential',
    displayName: 'Alex',
    email: EMAIL,
    username: USERNAME,
  },
  profiles: [{ displayName: 'Sam', id: 'child-1' }],
});

const RENEWED = () =>
  new Response('{}', {
    headers: {
      'set-cookie':
        'ckns_atkn=fresh-value; Domain=.bbc.co.uk; Path=/; Secure; HttpOnly',
    },
  });

/** Answers the profiles in turn, and the session's renewal with `renewal` */
const serve = (
  answers: Array<() => Response>,
  renewal: () => Response = RENEWED,
) => {
  const asked: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      asked.push(url);
      if (url.startsWith(PROFILES_URL)) {
        return (answers.shift() ?? (() => Response.json(profiles())))();
      }
      return renewal();
    }),
  );
  return asked;
};

const REFUSED = () => new Response(null, { status: 401 });

describe('readActiveProfile', () => {
  it('reads the account holder as the placeholder profile, with their display name only', async () => {
    serve([() => Response.json(profiles())]);
    const read = await readActiveProfile(jar());
    expect(read).toEqual({
      ok: true,
      profile: { id: 'default', name: 'Alex' },
    });
    expect(JSON.stringify(read)).not.toContain(EMAIL);
    expect(JSON.stringify(read)).not.toContain(USERNAME);
  });

  it('reads an account holder named as `admin` as the placeholder too', async () => {
    serve([() => Response.json(profiles('admin'))]);
    expect(await readActiveProfile(jar())).toEqual({
      ok: true,
      profile: { id: 'default', name: 'Alex' },
    });
  });

  it('reads a child profile by its id and name', async () => {
    serve([() => Response.json(profiles('child-1'))]);
    expect(await readActiveProfile(jar())).toEqual({
      ok: true,
      profile: { id: 'child-1', name: 'Sam' },
    });
  });

  it('keeps an active profile the list doesn’t name, without a name', async () => {
    serve([() => Response.json(profiles('child-2'))]);
    expect(await readActiveProfile(jar())).toEqual({
      ok: true,
      profile: { id: 'child-2', name: null },
    });
  });

  it('renews an expired token once, as /my/plays does, and reads again', async () => {
    const asked = serve([REFUSED]);
    const session = jar();
    expect(await readActiveProfile(session)).toMatchObject({ ok: true });
    expect(asked.map((url) => new URL(url).pathname)).toEqual([
      '/session/profiles',
      '/session',
      '/session/profiles',
    ]);
    expect(session.header()).toBe('ckns_atkn=fresh-value');
  });

  it('is signed out when the BBC refuses the renewal', async () => {
    serve([REFUSED], () => new Response(null, { status: 401 }));
    expect(await readActiveProfile(jar())).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('is a failed read, never signed out, when refused with the fresh token', async () => {
    serve([REFUSED, REFUSED]);
    expect(await readActiveProfile(jar())).toEqual({
      ok: false,
      reason: 'read-failed',
    });
  });

  it('renews nothing on a 403: an edge', async () => {
    const asked = serve([() => new Response(null, { status: 403 })]);
    expect(await readActiveProfile(jar())).toEqual({
      ok: false,
      reason: 'read-failed',
    });
    expect(asked).toHaveLength(1);
  });

  it('tries later when the session service is down', async () => {
    serve([
      () => new Response(null, { status: 503 }),
      () => new Response(null, { status: 503 }),
    ]);
    expect(await readActiveProfile(jar())).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('is changed when the answer isn’t in its shape', async () => {
    serve([() => Response.json({ profiles: [] })]);
    expect(await readActiveProfile(jar())).toEqual({
      ok: false,
      reason: 'changed',
    });
  });
});
