import { beforeEach, describe, expect, it, vi } from 'vitest';

const detect = vi.hoisted(() =>
  vi.fn(
    async (_input: Readonly<{ paths: ReadonlyArray<string> }>) => new Map(),
  ),
);
vi.mock('@/lib/detectDominantColorFromImage', () => ({
  detectDominantColorsFromImages: detect,
}));

import { withProviderColors } from './providerColors';

beforeEach(() => detect.mockClear());

describe('withProviderColors', () => {
  it('gives a service its own colour under any name TMDB uses for it', async () => {
    const colored = await withProviderColors([
      { id: 337, logoPath: '/disney.jpg', name: 'Disney Plus' },
      { id: 119, logoPath: '/prime.jpg', name: 'Amazon Prime Video' },
      { id: 41, logoPath: '/itvx.jpg', name: 'ITVX' },
    ]);
    expect(colored.map((provider) => provider.color)).toEqual([
      '#0E47BA',
      '#00A8E1',
      '#102C3D',
    ]);
    expect(detect).toHaveBeenCalledWith(expect.objectContaining({ paths: [] }));
  });

  it('leaves a plan its own colour: Netflix with Ads is its own pick', async () => {
    const [plan] = await withProviderColors([
      { id: 1796, logoPath: '/ads.jpg', name: 'Netflix Standard with Ads' },
    ]);
    expect(detect).toHaveBeenCalledWith(
      expect.objectContaining({ paths: ['/ads.jpg'] }),
    );
    expect(plan?.color).not.toBe('#E50914');
  });
});
