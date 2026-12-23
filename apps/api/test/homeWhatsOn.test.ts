import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import { WhatsOnSchema } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readAnswer } from './answer';
import { db } from './db';
import { onTmdb } from './fakeHttp';
import { request } from './request';

const show = (id: number) => ({
  backdrop_path: `/b${id}.jpg`,
  first_air_date: '2008-01-20',
  id,
  name: `Show ${id}`,
  popularity: 10,
  poster_path: `/p${id}.jpg`,
});

const whatsOn = async (date: string) => {
  vi.setSystemTime(new Date(`${date}T10:00:00Z`));
  db.reset();
  const response = await request(`/home/whats-on?date=${date}`);
  return {
    body: await readAnswer(response, WhatsOnSchema),
    cacheControl: response.headers.get('cache-control'),
    status: response.status,
  };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });

  onTmdb('/discover/tv', { results: [1, 2, 3, 4, 5, 6].map(show) });
  // What's on's shows: every one has a logo but show 2
  for (const id of [1, 2, 3, 4, 5, 6]) {
    onTmdb(`/tv/${id}`, show(id));
    onTmdb(`/tv/${id}/images`, {
      backdrops: [{ file_path: `/text-free-${id}.jpg`, iso_639_1: null }],
      logos:
        id === 2 ? [] : [{ file_path: `/logo-${id}.png`, iso_639_1: 'en' }],
      posters: [],
    });
  }
  onTmdb('/watch/providers/tv', {
    results: [
      {
        display_priority: 1,
        logo_path: '/netflix.jpg',
        provider_id: 8,
        provider_name: 'Netflix',
      },
      {
        display_priority: 2,
        logo_path: '/max.jpg',
        provider_id: 1899,
        provider_name: 'HBO Max',
      },
    ],
  });
  onTmdb('/network/2552', {
    id: 2552,
    logo_path: '/appletv.png',
    name: 'Apple TV',
  });
  onTmdb('/network/4330', { id: 4330, logo_path: null, name: 'Paramount+' });
  onTmdb('/network/1024', { id: 1024, logo_path: null, name: 'Prime Video' });
  onTmdb('/network/2739', {
    id: 2739,
    logo_path: '/disney.png',
    name: 'Disney+',
  });
});

const DAY = '2026-11-09';

describe('GET /home/whats-on', () => {
  it('rejects a bad date', async () => {
    expect((await request('/home/whats-on?date=x')).status).toBe(400);
  });

  it('is every channel of the remote, each with its mark and its show', async () => {
    const { channels } = (await whatsOn(DAY)).body;

    expect(channels.map(({ network }) => network.name)).toEqual([
      'Netflix',
      'HBO',
      'Apple TV',
      'Paramount+',
      'Prime Video',
      'Disney+',
    ]);
    // The service icon where there is one, else the network's wordmark
    expect(
      channels.map(({ network }) => [network.logoKind, network.logo]),
    ).toEqual([
      ['icon', expect.stringContaining('/netflix.jpg')],
      ['icon', expect.stringContaining('/max.jpg')],
      ['wordmark', expect.stringContaining('/appletv.png')],
      // no provider icon listed and no network logo: an empty wordmark
      ['wordmark', ''],
      ['wordmark', ''],
      ['wordmark', expect.stringContaining('/disney.png')],
    ]);
    // Each channel's show carries its logo when it has one (one URL), read
    // with its artwork: discover's items have none
    for (const { series } of channels) {
      if (series.id === 2) {
        expect(series.titleTreatmentImage).toBeUndefined();
      } else {
        expect(series.titleTreatmentImage).toContain(`/logo-${series.id}.png`);
      }
      expect(series.backdropImage).toContain(`/text-free-${series.id}.jpg`);
    }
  });

  it('is another pick on each channel the next day', async () => {
    const picks = async (date: string) =>
      (await whatsOn(date)).body.channels.map(({ series }) => series.id);
    const today = await picks(DAY);
    const tomorrow = await picks('2026-11-10');

    expect(tomorrow).toHaveLength(today.length);
    for (const [index, id] of tomorrow.entries()) {
      expect(id).not.toBe(today[index]);
    }
  });

  it('is cached per day and medium at the CDN', async () => {
    const { cacheControl } = await whatsOn(DAY);

    expect(cacheControl).toContain('s-maxage=604800');
    expect(db.dump('Cache').map((item) => item.pk)).toContain(
      `CACHE#home:whats-on:v${HOME_BUILDS_VERSION}:${DAY}`,
    );
  });

  it('keeps a channel whose wordmark lookup fails, without it, for an hour', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTmdb('/network/2552', { status_message: 'boom' }, { status: 500 });

    const { body, cacheControl, status } = await whatsOn(DAY);

    expect(status).toBe(200);
    expect(cacheControl).toBe('public, max-age=300, s-maxage=3600');
    expect(
      body.channels.find(({ network }) => network.id === 2552)?.network.logo,
    ).toBe('');
  });

  it('answers 404 when nothing is on', async () => {
    onTmdb('/discover/tv', { results: [] });
    vi.setSystemTime(new Date(`${DAY}T10:00:00Z`));

    expect((await request(`/home/whats-on?date=${DAY}`)).status).toBe(404);
  });
});
