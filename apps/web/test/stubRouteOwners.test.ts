import type { LibraryIds, SeriesPrefs, SeriesStatus } from '@tvseri.es/schemas';
import { beforeAll, describe, expect, it } from 'vitest';

import { answer, loadRoutes } from '../e2e/stub-api/dispatch.ts';
import { VIEWERS } from '../e2e/stub-api/fixtures/show/store.ts';
import { libraryIds } from '../e2e/stub-api/fixtures/user-profile/library.ts';
import type { StubRoute } from '../e2e/stub-api/types';

/**
 * A signed-in viewer's request through the stub's own first-answer loop:
 * every fixture's routes in file order, so a fixture that sorts first and
 * answers for the same viewer shadows the one that owns the state.
 */
let routes: StubRoute[];
beforeAll(async () => {
  routes = await loadRoutes();
});

const ALEX = VIEWERS.alex.id;
// The stub decodes the token without verifying it (`properties.id`)
const bearer = (id: string) =>
  `Bearer x.${Buffer.from(JSON.stringify({ properties: { id } })).toString('base64url')}.x`;
const token = bearer(ALEX);

const call = async <T>(method: string, path: string, body?: unknown) => {
  const reply = await answer(routes, {
    body,
    headers: { authorization: token },
    method,
    path,
    query: new URLSearchParams(),
  });
  return reply?.body as T;
};

/** Lantern Bay: alex has watched its specials only */
const LANTERN_BAY = 900006;

describe("the stub's viewer routes", () => {
  it('keep a skip: the reply and the next status read carry it', async () => {
    const prefs = await call<SeriesPrefs>(
      'PATCH',
      `/me/series/${LANTERN_BAY}/prefs`,
      { skip: ['S01E02'] },
    );
    expect(prefs.skipped).toContain('S01E02');
    const status = await call<SeriesStatus>(
      'GET',
      `/me/series/${LANTERN_BAY}/status`,
    );
    expect(status.prefs.skipped).toContain('S01E02');
  });

  it('keep a skip on a show of the profile Library, whose status the Library answers', async () => {
    const [id] = libraryIds('alex').inProgress;
    await call('PATCH', `/me/series/${id}/prefs`, { skip: ['S01E01'] });
    const status = await call<SeriesStatus>('GET', `/me/series/${id}/status`);
    expect(status.isFavorited).toBeTypeOf('boolean');
    expect(status.prefs.skipped).toContain('S01E01');
  });

  it("list a show the viewer marks among the library's ids", async () => {
    const before = await call<LibraryIds>('GET', '/me/library-ids');
    expect(before.inProgress).not.toContain(LANTERN_BAY);
    await call('POST', `/user/${ALEX}/watched/series/${LANTERN_BAY}/season/1`, {
      watchProvider: null,
    });
    const after = await call<LibraryIds>('GET', '/me/library-ids');
    expect(after.inProgress).toContain(LANTERN_BAY);
  });

  it('refuse the library ids without a token', async () => {
    const reply = await answer(routes, {
      body: undefined,
      headers: {},
      method: 'GET',
      path: '/me/library-ids',
      query: new URLSearchParams(),
    });
    expect(reply?.status).toBe(401);
  });

  it("keep the profile Library's shows in the library's ids (New to you, relation pills)", async () => {
    const profile = libraryIds('alex');
    const ids = await call<LibraryIds>('GET', '/me/library-ids');
    for (const list of [
      'favorites',
      'inProgress',
      'watched',
      'watchlist',
    ] as const) {
      expect(ids[list]).toEqual(expect.arrayContaining([...profile[list]]));
    }
  });

  // the stub refuses what the API refuses, so a page can't pass against the
  // stub and fail against the API: a service needs an id; whatever an older
  // client sends along is dropped (the API names it from TMDB)
  it('refuse a saved service the API refuses, take one named by id', async () => {
    const save = (provider: Record<string, unknown>) =>
      answer(routes, {
        body: { watchProviders: [provider] },
        headers: { authorization: token },
        method: 'PUT',
        path: '/me/watch-providers',
        query: new URLSearchParams(),
      });
    expect((await save({ name: 'Netflix' }))?.status).toBe(400);
    expect((await save({ id: 1.5 }))?.status).toBe(400);
    expect((await save({ id: 8 }))?.status ?? 200).toBe(200);
    const saved = await save({
      id: 8,
      logoPath: 'https://x.example/a.png',
      name: 'Forged',
    });
    expect(saved?.status ?? 200).toBe(200);
  });

  // the API answers Home's personal rows for every member (empty without a
  // favourite, a finished show or a watchlist): a 404 here put a failed row
  // and the dev overlay's issue on any stub viewer's Home
  it.each(Object.keys(VIEWERS) as Array<keyof typeof VIEWERS>)(
    "answer Home's personal rows for %s, as the API does for every member",
    async (name) => {
      const read = (path: string) =>
        answer(routes, {
          body: undefined,
          headers: { authorization: bearer(VIEWERS[name].id) },
          method: 'GET',
          path,
          query: new URLSearchParams(),
        });
      const because = await read('/me/home/because-you-watched');
      expect(because?.status ?? 200).toBe(200);
      expect(because?.body).toMatchObject({ items: expect.any(Array) });
      const genre = await read('/me/home/more-genre');
      expect(genre?.status ?? 200).toBe(200);
      expect(genre?.body).toMatchObject({ items: expect.any(Array) });
    },
  );

  it("leave Home's own member her populated personal rows", async () => {
    const reply = await answer(routes, {
      body: undefined,
      headers: { authorization: bearer('stub-user-nina') },
      method: 'GET',
      path: '/me/home/because-you-watched',
      query: new URLSearchParams(),
    });
    expect(
      (reply?.body as { items: unknown[] } | undefined)?.items.length,
    ).toBeGreaterThan(0);
  });
});
