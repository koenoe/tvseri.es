import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { WatchProviderSchema } from './watch-provider';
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
  v.safeParse(WatchProviderSchema, provider).success;

describe('WatchProviderSchema', () => {
  it('takes a TMDB service, one without a logo, and Plex (id 0)', () => {
    expect(accepts(PROVIDER)).toBe(true);
    expect(accepts({ ...PROVIDER, logoPath: '' })).toBe(true);
    expect(accepts({ ...PROVIDER, id: 0, name: 'Plex' })).toBe(true);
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
