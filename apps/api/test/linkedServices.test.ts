import { type ConnectionService, UserSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { beforeEach, describe, expect, it } from 'vitest';

import { addWatchProvider } from '@/lib/db/user/linkedServices';

import { db } from './db';
import { fakeProviderCatalogue } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

/**
 * If it syncs, it's one of your services: a connected service is always in
 * the member's list. Reorderable, never removed by a save; Disconnect can
 * take it out when asked to.
 */

const NETFLIX = { id: 8, logo: '', logoPath: '/n.jpg', name: 'Netflix' };
const CHANNEL_4 = { id: 103, logo: '', logoPath: '/c4.jpg', name: 'Channel 4' };
const PLEX = { id: 538, logo: '', logoPath: '/plex.jpg', name: 'Plex' };
const ITVX = { id: 41, logo: '', logoPath: '/itvx.jpg', name: 'ITVX' };
/** Netflix's plan with ads: syncs as Netflix, yet the member's own pick */
const NETFLIX_ADS = {
  id: 1796,
  logo: '',
  logoPath: '/na.jpg',
  name: 'Netflix Standard with Ads',
};

// A save stores each service as TMDB lists it, by id
beforeEach(() => {
  fakeProviderCatalogue([CHANNEL_4, PLEX, ITVX, NETFLIX_ADS]);
});

/** A stored connection, as a link leaves it (only what the reads look at) */
const seedConnection = (service: ConnectionService) =>
  db.seed('Connections', [
    {
      createdAt: 1,
      lastSyncedAt: 1,
      latestEpisodeTitle: null,
      latestTitle: null,
      latestWatchedAt: null,
      pk: `USER#${USER_ID}`,
      profileId: 'p',
      profileName: null,
      secret: 'x',
      service,
      sk: `SERVICE#${service}`,
      status: 'ok',
      total: null,
      userAgent: null,
      userId: USER_ID,
      via: 'extension',
    },
  ]);

const stored = () =>
  (
    db.dump('Users').find((item) => item.id === USER_ID)?.watchProviders as
      | Array<{ name: string }>
      | undefined
  )?.map((provider) => provider.name);

const me = async () =>
  (
    (await (await request('/me', { as: USER_ID })).json()) as {
      watchProviders?: Array<{ name: string }>;
    }
  ).watchProviders?.map((provider) => provider.name);

const save = (watchProviders: ReadonlyArray<typeof NETFLIX>) =>
  request('/me/watch-providers', {
    as: USER_ID,
    body: { watchProviders },
    method: 'PUT',
  });

describe('a connected service the member once removed', () => {
  it('is back at the end of their list on their next read, and saved', async () => {
    seedUser({ linkedServicesKeptAt: undefined, watchProviders: [CHANNEL_4] });
    seedConnection('netflix');

    expect(await me()).toEqual(['Channel 4', 'Netflix']);
    expect(stored()).toEqual(['Channel 4', 'Netflix']);
  });

  it('is looked for once: a later read never appends (a link adds its own)', async () => {
    seedUser({ linkedServicesKeptAt: undefined, watchProviders: [CHANNEL_4] });
    await me();
    // Linked after the one look: the link adds it itself, so a read never
    // needs to
    seedConnection('bbc');

    expect(await me()).toEqual(['Channel 4']);
  });

  it('fits in a full list: the last service that doesn’t sync makes room', async () => {
    const full = Array.from({ length: 60 }, (_, index) => ({
      id: 1000 + index,
      logo: '',
      logoPath: '',
      name: `Service ${index + 1}`,
    }));
    seedUser({ linkedServicesKeptAt: undefined, watchProviders: full });
    seedConnection('netflix');

    const names = await me();
    expect(names).toHaveLength(60);
    expect(names?.at(-1)).toBe('Netflix');
    expect(names?.at(-2)).toBe('Service 59');
    expect(stored()?.at(-1)).toBe('Netflix');
  });

  it('leaves a list that already has it as it is', async () => {
    seedUser({
      linkedServicesKeptAt: undefined,
      watchProviders: [NETFLIX, CHANNEL_4],
    });
    seedConnection('netflix');

    expect(await me()).toEqual(['Netflix', 'Channel 4']);
  });
});

describe('linking with a full list', () => {
  it('makes room: the last service that doesn’t sync goes', async () => {
    const full = Array.from({ length: 60 }, (_, index) => ({
      id: 1000 + index,
      logo: '',
      logoPath: '',
      name: `Service ${index + 1}`,
    }));
    seedUser({ watchProviders: full });
    seedConnection('netflix');

    expect(await addWatchProvider(USER_ID, NETFLIX)).toBe(true);
    expect(stored()).toHaveLength(60);
    expect(stored()?.at(-1)).toBe('Netflix');
  });
});

describe('Netflix with Ads beside a connected Netflix: two picks', () => {
  it('a link adds Netflix though the plan with ads is listed', async () => {
    seedUser({ watchProviders: [NETFLIX_ADS] });
    seedConnection('netflix');

    expect(await addWatchProvider(USER_ID, NETFLIX)).toBe(true);
    expect(stored()).toEqual(['Netflix Standard with Ads', 'Netflix']);
  });

  it('a link into a full list that holds the plan still adds Netflix', async () => {
    const full = [
      NETFLIX_ADS,
      ...Array.from({ length: 59 }, (_, index) => ({
        id: 1000 + index,
        logo: '',
        logoPath: '',
        name: `Service ${index + 1}`,
      })),
    ];
    seedUser({ watchProviders: full });
    seedConnection('netflix');

    expect(await addWatchProvider(USER_ID, NETFLIX)).toBe(true);
    expect(stored()).toHaveLength(60);
    expect(stored()?.[0]).toBe('Netflix Standard with Ads');
    expect(stored()?.at(-1)).toBe('Netflix');
  });

  it('a save of only the plan keeps the connected Netflix', async () => {
    seedUser({ watchProviders: [NETFLIX, NETFLIX_ADS] });
    seedConnection('netflix');

    expect((await save([NETFLIX_ADS])).status).toBe(200);
    expect(stored()).toEqual(['Netflix', 'Netflix Standard with Ads']);
  });

  it('a save without the plan removes it: it doesn’t sync on its own', async () => {
    seedUser({ watchProviders: [NETFLIX_ADS, NETFLIX] });
    seedConnection('netflix');

    expect((await save([NETFLIX])).status).toBe(200);
    expect(stored()).toEqual(['Netflix']);
  });
});

describe('PUT /me/watch-providers with a connected service', () => {
  it('reorders it like any other', async () => {
    seedUser({ watchProviders: [NETFLIX, CHANNEL_4] });
    seedConnection('netflix');

    expect((await save([CHANNEL_4, NETFLIX])).status).toBe(200);
    expect(stored()).toEqual(['Channel 4', 'Netflix']);
  });

  it('never removes it: a list without it keeps it where it was, and says so', async () => {
    seedUser({ watchProviders: [CHANNEL_4, NETFLIX] });
    seedConnection('netflix');

    const response = await save([CHANNEL_4, ITVX]);
    expect(response.status).toBe(200);
    expect(stored()).toEqual(['Channel 4', 'Netflix', 'ITVX']);
    // what was saved, so the page shows that rather than what it sent
    // the web reads the answer as a user
    const body = v.parse(UserSchema, await response.json());
    expect(body.watchProviders?.map((p) => p.name)).toEqual([
      'Channel 4',
      'Netflix',
      'ITVX',
    ]);
  });

  it('adds one the page didn’t know yet (linked in another tab) at the end', async () => {
    seedUser({ watchProviders: [CHANNEL_4] });
    seedConnection('netflix');
    // linked after this page read the list: the link put it at the end
    await request('/me', { as: USER_ID });

    await save([ITVX, CHANNEL_4]);
    expect(stored()).toEqual(['ITVX', 'Channel 4', 'Netflix']);
  });

  it('removes a service that isn’t connected', async () => {
    seedUser({ watchProviders: [NETFLIX, CHANNEL_4] });

    await save([CHANNEL_4]);
    expect(stored()).toEqual(['Channel 4']);
  });
});

describe('Plex in the member’s services', () => {
  // TMDB's Plex is Plex's free catalogue, apart from the member's media
  // server: the scrobble webhook never pins it
  it('is no connectable service: a save without it removes it', async () => {
    seedUser({ watchProviders: [PLEX, CHANNEL_4] });

    const response = await save([CHANNEL_4]);
    expect(response.status).toBe(200);
    expect(stored()).toEqual(['Channel 4']);
  });
});

describe('DELETE /me/connections/:service?remove=services', () => {
  const disconnect = (query = '') =>
    request(`/me/connections/netflix${query}`, {
      as: USER_ID,
      method: 'DELETE',
    });

  it('also takes the service out of the list, saying where it was', async () => {
    seedUser({ watchProviders: [CHANNEL_4, NETFLIX, ITVX] });
    seedConnection('netflix');

    const response = await disconnect('?remove=services');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ removedAt: 1 });
    expect(stored()).toEqual(['Channel 4', 'ITVX']);
    expect(
      db.dump('Connections').some((item) => item.sk === 'SERVICE#netflix'),
    ).toBe(false);
  });

  it('takes out Netflix only, never the plan with ads picked beside it', async () => {
    seedUser({ watchProviders: [NETFLIX_ADS, NETFLIX, CHANNEL_4] });
    seedConnection('netflix');

    const response = await disconnect('?remove=services');
    expect(await response.json()).toEqual({ removedAt: 1 });
    expect(stored()).toEqual(['Netflix Standard with Ads', 'Channel 4']);
  });

  it('says Netflix wasn’t listed when only the plan with ads is', async () => {
    seedUser({ watchProviders: [NETFLIX_ADS, CHANNEL_4] });
    seedConnection('netflix');

    const response = await disconnect('?remove=services');
    expect(await response.json()).toEqual({ removedAt: null });
    expect(stored()).toEqual(['Netflix Standard with Ads', 'Channel 4']);
  });

  it('says it wasn’t listed when it wasn’t', async () => {
    // Kept already, and a full list left it out
    seedUser({ watchProviders: [CHANNEL_4] });
    seedConnection('netflix');

    const response = await disconnect('?remove=services');
    expect(await response.json()).toEqual({ removedAt: null });
    expect(stored()).toEqual(['Channel 4']);
  });

  it('without it, leaves the list alone: still the member’s service, no longer synced', async () => {
    seedUser({ watchProviders: [NETFLIX, CHANNEL_4] });
    seedConnection('netflix');

    expect((await disconnect()).status).toBe(204);
    expect(stored()).toEqual(['Netflix', 'Channel 4']);
    await save([CHANNEL_4]);
    expect(stored()).toEqual(['Channel 4']);
  });

  it('refuses anything else in the query', async () => {
    seedUser();
    seedConnection('netflix');
    expect((await disconnect('?remove=everything')).status).toBe(400);
  });
});
