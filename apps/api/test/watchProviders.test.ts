import { NETFLIX_WATCH_PROVIDER } from '@tvseri.es/constants';
import { buildLogoImageUrl } from '@tvseri.es/utils';
import { beforeEach, describe, expect, it } from 'vitest';

import { findUser, updateUser } from '@/lib/db/user';

import { db } from './db';
import { requestedUrls, resetRequests } from './fakeHttp';
import { fakeProviderCatalogue } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const TMDB_LOGO = 'https://image.tmdb.org/t/p/w92/netflix.jpg';

const provider = (overrides: Readonly<Record<string, unknown>> = {}) => ({
  color: '#e50914',
  id: 8,
  logo: TMDB_LOGO,
  logoPath: '/netflix.jpg',
  name: 'Netflix',
  ...overrides,
});

const put = (watchProviders: ReadonlyArray<unknown>) =>
  request('/me/watch-providers', {
    as: USER_ID,
    body: { watchProviders },
    method: 'PUT',
  });

const publicProviders = async () => {
  const response = await request('/user/by-username/user-aaaa');
  const body = (await response.json()) as { watchProviders?: unknown };
  return body.watchProviders;
};

describe('streaming services (PUT /me/watch-providers)', () => {
  beforeEach(() => {
    fakeProviderCatalogue([
      { id: 2, logoPath: '/apple.jpg', name: 'Apple TV Store' },
      ...Array.from({ length: 60 }, (_, index) => ({
        id: index + 10,
        name: `Service ${index + 10}`,
      })),
    ]);
  });

  it('a save right after another wins, even from a user read before the first landed', async () => {
    seedUser();
    // the auth's read is eventually consistent: a quick second save can
    // carry the user as it was before the first save
    const stale = (await findUser({ userId: USER_ID }))!;
    await updateUser(stale, { watchProviders: [provider()] });

    await expect(
      updateUser(stale, {
        country: 'NL',
        watchProviders: [provider({ id: 9, name: 'Prime Video' })],
      }),
    ).resolves.toBeDefined();
    const saved = await findUser({ userId: USER_ID });
    expect(saved?.watchProviders?.map((p) => p.name)).toEqual(['Prime Video']);
    expect(saved?.country).toBe('NL');
  });

  it('a profile edit from a stale read is still refused', async () => {
    seedUser();
    const stale = (await findUser({ userId: USER_ID }))!;
    await updateUser(stale, { watchProviders: [provider()] });
    await expect(updateUser(stale, { name: 'Someone' })).rejects.toThrow();
  });

  it('stores TMDB’s name and logo and the service’s colour, never the ones sent', async () => {
    seedUser();

    const response = await put([
      provider({
        color: '#000000',
        logo: 'https://tracker.example/p.gif',
        logoPath: '/forged.jpg',
        name: 'Visit spam.example',
      }),
      provider({ id: 2, name: 'Also forged' }),
    ]);

    expect(response.status).toBe(200);
    const shown = [
      {
        color: '#E50914',
        id: 8,
        logo: buildLogoImageUrl(NETFLIX_WATCH_PROVIDER.logoPath),
        logoPath: NETFLIX_WATCH_PROVIDER.logoPath,
        name: 'Netflix',
      },
      expect.objectContaining({
        id: 2,
        logo: buildLogoImageUrl('/apple.jpg'),
        logoPath: '/apple.jpg',
        name: 'Apple TV Store',
      }),
    ];
    expect(await publicProviders()).toEqual(shown);
    expect(await response.json()).toMatchObject({ watchProviders: shown });
    expect(JSON.stringify(db.dump('Users'))).not.toContain('orged');
  });

  it('takes a save of ids alone (the names are the API’s)', async () => {
    seedUser();

    const response = await put([{ id: 8 }, { id: 2 }]);

    expect(response.status).toBe(200);
    expect(
      ((await publicProviders()) as ReadonlyArray<{ name: string }>).map(
        (p) => p.name,
      ),
    ).toEqual(['Netflix', 'Apple TV Store']);
  });

  it('refuses a service TMDB doesn’t list and keeps the saved list', async () => {
    seedUser({ watchProviders: [provider()] });

    const response = await put([provider({ id: 424_242, name: 'Spam TV' })]);

    expect(response.status).toBe(400);
    expect(db.dump('Users')[0]?.watchProviders).toEqual([provider()]);
  });

  it('keeps a saved service TMDB no longer lists when the page sends the list back', async () => {
    const retired = provider({
      color: '#123456',
      id: 424_242,
      name: 'Gone TV',
    });
    seedUser({ watchProviders: [retired] });

    const response = await put([retired, { id: 2 }]);

    expect(response.status).toBe(200);
    expect(db.dump('Users')[0]?.watchProviders).toEqual([
      retired,
      expect.objectContaining({ id: 2, name: 'Apple TV Store' }),
    ]);
  });

  it('reads TMDB’s list once a day, not once a save', async () => {
    seedUser();
    await put([{ id: 2 }]);
    resetRequests();

    await put([{ id: 2 }, { id: 8 }]);

    expect(
      requestedUrls().filter((url) =>
        url.pathname.includes('/watch/providers'),
      ),
    ).toEqual([]);
  });

  it.each([
    [
      'a logo path that is a URL',
      { logoPath: 'https://tracker.example/p.gif' },
    ],
    ['a logo path outside TMDB’s shape', { logoPath: '/../x.gif' }],
    ['a fractional id', { id: 1.5 }],
    ['an empty name', { name: '' }],
    ['a long name', { name: 'x'.repeat(101) }],
    ['a colour that is not a hex', { color: 'url(x)' }],
  ])('refuses %s', async (_, overrides) => {
    seedUser();
    expect((await put([provider(overrides)])).status).toBe(400);
  });

  it('refuses more than 60 services', async () => {
    seedUser();
    const many = Array.from({ length: 61 }, (_, index) =>
      provider({ id: index + 10 }),
    );
    expect((await put(many)).status).toBe(400);
    expect((await put(many.slice(0, 60))).status).toBe(200);
  });

  it('drops stored services that fail validation on read, and never rewrites them', async () => {
    const stored = [
      provider(),
      provider({ id: 9, logo: 'https://tracker.example/p.gif', logoPath: 'x' }),
      provider({ id: 10, logo: 'https://tracker.example/p.gif' }),
    ];
    seedUser({ watchProviders: stored });

    expect(await publicProviders()).toEqual([
      expect.objectContaining({ id: 8, logo: TMDB_LOGO }),
      expect.objectContaining({ id: 10, logo: TMDB_LOGO }),
    ]);
    const me = (await (await request('/me', { as: USER_ID })).json()) as {
      watchProviders: unknown[];
    };
    expect(me.watchProviders).toHaveLength(2);
    expect(db.dump('Users')[0]?.watchProviders).toEqual(stored);
  });
});
