import { describe, expect, it, vi } from 'vitest';

import { viewerWith } from '@/auth/testing/viewerContext';

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-vercel-ip-country': 'NL' }),
}));

const { regionFor } = await import('./region');

const netflix = {
  id: 8,
  logo: 'https://image.tmdb.org/t/p/w92/netflix.jpg',
  logoPath: '/netflix.jpg',
  name: 'Netflix',
};

describe('regionFor', () => {
  it('is the viewer’s saved country and services', async () => {
    const ctx = viewerWith({ country: 'GB', watchProviders: [netflix] });
    expect(await regionFor(ctx)).toEqual({
      region: 'GB',
      services: [netflix],
    });
  });

  it('is where the request comes from, without a saved country', async () => {
    expect(await regionFor(viewerWith({}))).toEqual({
      region: 'NL',
      services: [],
    });
  });

  it('is where the request comes from, with no services, for a visitor or an unread profile', async () => {
    const empty = { region: 'NL', services: [] };
    expect(await regionFor(null)).toEqual(empty);
    expect(await regionFor(viewerWith(null))).toEqual(empty);
  });
});
