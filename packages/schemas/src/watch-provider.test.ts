import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { UpdateWatchProvidersForUserSchema, UserSchema } from './user';
import { WatchProviderBodySchema } from './watch-provider';
import {
  CreateWatchedItemBatchSchema,
  CreateWatchedItemSchema,
} from './watched';

const PROVIDER = {
  id: 8,
  logo: '',
  logoPath: '/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg',
  name: 'Netflix',
};

const accepts = (provider: unknown) =>
  v.safeParse(WatchProviderBodySchema, provider).success;

describe('WatchProviderBodySchema', () => {
  it('takes a service by id: TMDB ids and Plex (0)', () => {
    expect(accepts({ id: 8 })).toBe(true);
    expect(accepts({ id: 0 })).toBe(true);
    expect(accepts({ id: 1.5 })).toBe(false);
    expect(accepts({ id: -1 })).toBe(false);
    expect(accepts({ name: 'Netflix' })).toBe(false);
  });

  it('drops what the previous web deploy sends along: the API names the service from TMDB', () => {
    // Any name or logo: none of it is stored, so none of it can refuse a body
    const old = { ...PROVIDER, color: '#000', name: 'x'.repeat(500) };
    expect(v.parse(WatchProviderBodySchema, old)).toEqual({ id: 8 });
    expect(
      v.parse(UpdateWatchProvidersForUserSchema, { watchProviders: [old] }),
    ).toEqual({ watchProviders: [{ id: 8 }] });
  });

  it('holds in the mark and batch bodies, which keep only ids and numbers', () => {
    expect(
      v.parse(CreateWatchedItemSchema, { watchProvider: PROVIDER }),
    ).toEqual({ watchProvider: { id: 8 } });
    // The previous web deploy's row, with every display field it used to send
    const row = {
      episode: {
        airDate: '2020-01-01',
        episodeNumber: 1,
        runtime: 30,
        seasonNumber: 1,
        stillPath: null,
        title: 'Pilot',
      },
      tvSeries: { id: 1, posterPath: '', slug: 'show', title: 'Show' },
      userId: 'user',
      watchedAt: Date.UTC(2025, 0, 1),
    };
    expect(
      v.parse(CreateWatchedItemBatchSchema, [
        { ...row, watchProvider: PROVIDER },
      ]),
    ).toEqual([
      {
        episode: { episodeNumber: 1, runtime: 30, seasonNumber: 1 },
        tvSeries: { id: 1 },
        userId: 'user',
        watchedAt: Date.UTC(2025, 0, 1),
        watchProvider: { id: 8 },
      },
    ]);
  });
});

// The bounds are for what a body writes: a provider stored before them must
// still parse, or `GET /me` fails and its owner acts signed out
describe('UserSchema', () => {
  it('reads stored providers outside the input bounds', () => {
    const user = {
      createdAt: '2024-01-01T00:00:00.000Z',
      email: 'member@example.com',
      id: 'user',
      role: 'user',
      username: 'member',
      version: 1,
      watchProviders: [
        PROVIDER,
        { ...PROVIDER, name: '' },
        { ...PROVIDER, name: 'x'.repeat(101) },
        { ...PROVIDER, logoPath: 'https://image.example/logo.png' },
      ],
    };
    expect(v.safeParse(UserSchema, user).issues).toBeUndefined();
  });
});
