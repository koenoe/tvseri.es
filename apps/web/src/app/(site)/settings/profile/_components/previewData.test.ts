import type { User, WatchProvider } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import previewData from './previewData';

const provider = (id: number, name: string): WatchProvider =>
  ({ id, logo: `/${id}.png`, name }) as WatchProvider;

const SERVICES = [
  'Netflix',
  'BBC iPlayer',
  'Prime Video',
  'Apple TV+',
  'ITVX',
  'Channel 4',
  'Disney+',
  'Plex',
].map((name, index) => provider(index + 1, name));

const user = {
  createdAt: Date.UTC(2024, 2, 1),
  watchProviders: SERVICES,
} as unknown as User;

const counts = {
  episodes: 820,
  finished: 31,
  followers: 4,
  following: 2,
  shows: 40,
};

describe('previewData', () => {
  // The preview showed 6 of 8: the profile's own row decides what fits
  it('hands the preview every service the profile shows, in their order', () => {
    const { logos } = previewData(user, counts, Date.UTC(2026, 11, 1));
    expect(logos.map(({ name }) => name)).toEqual(
      SERVICES.map(({ name }) => name),
    );
  });

  it('crosses only what a logo needs', () => {
    const { logos } = previewData(user, counts, Date.UTC(2026, 11, 1));
    expect(logos[0]).toEqual({ id: 1, logo: '/1.png', name: 'Netflix' });
  });
});
