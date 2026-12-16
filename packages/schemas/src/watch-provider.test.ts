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
  it('takes a TMDB service, one without a logo, and Plex (id 0)', () => {
    expect(accepts(PROVIDER)).toBe(true);
    expect(accepts({ ...PROVIDER, logoPath: '' })).toBe(true);
    expect(accepts({ ...PROVIDER, id: 0, name: 'Plex' })).toBe(true);
  });

  it('takes a service named by id alone: the API names it from TMDB', () => {
    expect(accepts({ id: 8 })).toBe(true);
    expect(accepts({ id: 1.5 })).toBe(false);
    expect(accepts({ id: -1 })).toBe(false);
    expect(
      v.safeParse(UpdateWatchProvidersForUserSchema, {
        watchProviders: [{ id: 8 }],
      }).success,
    ).toBe(true);
  });

  it('refuses a name past 100 characters or an empty one', () => {
    expect(accepts({ ...PROVIDER, name: 'x'.repeat(100) })).toBe(true);
    expect(accepts({ ...PROVIDER, name: 'x'.repeat(101) })).toBe(false);
    expect(accepts({ ...PROVIDER, name: '' })).toBe(false);
  });

  it('refuses a logo path that is not a TMDB image path', () => {
    for (const logoPath of [
      'https://evil.example/x.jpg',
      '/../../x.jpg',
      '/x.jpg?q=1',
      `/${'a'.repeat(5000)}.html`,
    ]) {
      expect(accepts({ ...PROVIDER, logoPath })).toBe(false);
    }
  });

  it('holds in the mark and batch bodies', () => {
    const long = { ...PROVIDER, name: 'x'.repeat(101) };
    expect(
      v.safeParse(CreateWatchedItemSchema, { watchProvider: long }).success,
    ).toBe(false);
    expect(
      v.safeParse(CreateWatchedItemSchema, { watchProvider: PROVIDER }).success,
    ).toBe(true);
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
      v.safeParse(CreateWatchedItemBatchSchema, [
        { ...row, watchProvider: PROVIDER },
      ]).success,
    ).toBe(true);
    expect(
      v.safeParse(CreateWatchedItemBatchSchema, [
        { ...row, watchProvider: long },
      ]).success,
    ).toBe(false);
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
