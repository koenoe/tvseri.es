import { LambdaClient } from '@aws-sdk/client-lambda';
import { hexChannels } from '@tvseri.es/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  groundColor,
  quietTextContrast,
  readableColor,
} from '@/lib/groundColor';

import { db } from './db';
import { onTmdb } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

/**
 * Every page colour the API serves follows `groundColor` (white/60 text on
 * it at 4.5:1, not too vivid), whichever rule it was stored under, and nothing stored is
 * rewritten or deleted to get there.
 */

const MUSTARD = '#d9a521';
const SERVED_MUSTARD = groundColor(MUSTARD)!;

const v1 = (path: string) => `CACHE#detectDominantColorFromImage:v1:${path}`;
const v2 = (path: string) => `CACHE#detectDominantColorFromImage:v2:${path}`;

const lambdaReturns = (color: string) =>
  vi.spyOn(LambdaClient.prototype, 'send').mockImplementation(async () => ({
    Payload: new TextEncoder().encode(JSON.stringify({ color })),
  }));

const seriesColor = async (id: number) =>
  (
    (await (await request(`/series/${id}`)).json()) as Readonly<{
      backdropColor: string;
    }>
  ).backdropColor;

const show = (id: number, backdrop: string) =>
  fakeShow({
    extra: { backdrop_path: backdrop },
    id,
    seasons: [{ airDate: '2020-01-01', episodes: 1 }],
  });

afterEach(() => {
  vi.restoreAllMocks();
});

/** The Cache table without the show's details the page stores (`tmdb-series`) */
const cacheBesidesDetails = () =>
  db
    .dump('Cache')
    .filter((item) => !String(item.pk).startsWith('CACHE#tmdb-series:'));

describe('a series’ detected colour', () => {
  it('serves a colour stored under the old rule (v1) corrected, without rewriting it or calling the Lambda', async () => {
    const send = lambdaReturns('#000000');
    show(1, '/old.jpg');
    const stored = { pk: v1('/old.jpg'), value: MUSTARD };
    db.seed('Cache', [stored]);

    const served = await seriesColor(1);
    // Mustard fails the rule as stored: it must come out darker, and pass
    expect(served).not.toBe(MUSTARD);
    expect(quietTextContrast(hexChannels(served))).toBeGreaterThanOrEqual(4.5);
    expect(served).toBe(SERVED_MUSTARD);
    expect(send).not.toHaveBeenCalled();
    expect(cacheBesidesDetails()).toEqual([stored]);
  });

  it('prefers the current key (v2) over the old one', async () => {
    show(2, '/both.jpg');
    db.seed('Cache', [
      { pk: v1('/both.jpg'), value: MUSTARD },
      { pk: v2('/both.jpg'), value: '#29251f' },
    ]);

    expect(await seriesColor(2)).toBe('#29251f');
  });

  it('stores a new detection under v2 as the Lambda gave it, and serves it as a ground', async () => {
    const detected = readableColor('#e50a07')!;
    lambdaReturns(detected);
    show(3, '/new.jpg');

    const served = await seriesColor(3);
    expect(served).toBe(groundColor(detected));
    expect(served).not.toBe(detected);
    expect(cacheBesidesDetails()).toEqual([
      expect.objectContaining({ pk: v2('/new.jpg'), value: detected }),
    ]);
  });

  it('GET /dominant-color answers with the corrected colour', async () => {
    db.seed('Cache', [{ pk: v1('/dc.jpg'), value: MUSTARD }]);

    const response = await request(
      `/dominant-color?url=${encodeURIComponent('https://image.tmdb.org/t/p/w780/dc.jpg')}`,
    );

    expect(await response.json()).toEqual({ hex: SERVED_MUSTARD });
  });
});

describe('an admin’s saved page colour', () => {
  const saved = (id: number, backdropColor: string) => ({
    backdropColor,
    backdropImagePath: '/picked.jpg',
    pk: `SERIES#${id}`,
    updatedAt: 1,
  });

  it('is served corrected on the series and in the picker, the stored pick untouched', async () => {
    show(4, '/auto.jpg');
    onTmdb('/tv/4/images', { backdrops: [], logos: [] });
    const item = saved(4, MUSTARD);
    db.seed('PreferredImages', [item]);

    expect(await seriesColor(4)).toBe(SERVED_MUSTARD);
    const images = (await (
      await request('/series/4/images')
    ).json()) as Readonly<{
      preferred: Readonly<{ backdropColor: string }>;
    }>;
    expect(images.preferred.backdropColor).toBe(SERVED_MUSTARD);
    expect(db.dump('PreferredImages')).toEqual([item]);
  });

  it('serves a malformed stored colour as the unknown colour', async () => {
    show(5, '/auto.jpg');
    db.seed('PreferredImages', [saved(5, 'red')]);

    expect(await seriesColor(5)).toBe('#000000');
  });

  describe('a new save', () => {
    beforeEach(() => {
      seedUser({ role: 'admin' });
    });

    it('stores the colour as it will be served', async () => {
      await request('/admin/preferred-images/series/6', {
        admin: true,
        as: USER_ID,
        body: { backdropColor: MUSTARD, backdropImagePath: '/picked.jpg' },
        method: 'PUT',
      });

      expect(db.dump('PreferredImages')[0]).toMatchObject({
        backdropColor: SERVED_MUSTARD,
      });
    });
  });
});
