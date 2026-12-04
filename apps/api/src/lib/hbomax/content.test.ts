import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HboSession } from './client';
import { shapeOf } from './content';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));

describe('shapeOf', () => {
  it("names a row's keys and its links' keys, never their values", () => {
    const shape = shapeOf({
      data: [
        {
          attributes: { name: 'A title' },
          id: 'video-1',
          relationships: { edit: { data: { id: 'edit-1' } } },
          type: 'video',
        },
      ],
    });
    expect(shape).toBe(
      'row keys attributes,id,relationships,type; relationships edit; included none',
    );
    expect(shape).not.toMatch(/A title|video-1|edit-1/);
  });

  // The production log of 3 Dec 2026: episodes that link only their season
  it('reads an episode that links only its season as the log saw it', () => {
    expect(
      shapeOf({
        data: [
          {
            attributes: {},
            id: 'video-1',
            relationships: {
              creditGroups: { data: [] },
              edit: link('edit-1', 'edit'),
              images: { data: [] },
              ratingDescriptors: { data: [] },
              ratings: { data: [] },
              season: link('season-1', 'season'),
            },
            type: 'video',
          },
        ],
      }),
    ).toBe(
      'row keys attributes,id,relationships,type; relationships creditGroups,edit,images,ratingDescriptors,ratings,season; included none',
    );
  });

  it('names each type sent along with its links’ keys, never their ids', () => {
    const shape = shapeOf({
      data: [{ id: 'video-1' }],
      included: [
        { id: 'season-1', relationships: { show: {} }, type: 'season' },
        { id: 'season-2', relationships: {}, type: 'season' },
        { attributes: { name: 'A show' }, id: 'show-1', type: 'show' },
      ],
    });
    expect(shape).toBe(
      'row keys id; relationships none; included season (relationships show), show (relationships none)',
    );
    expect(shape).not.toMatch(/season-1|show-1|A show/);
  });

  it('says when the rows carry no links or there are no rows', () => {
    expect(shapeOf({ data: [{ id: 'video-1' }] })).toBe(
      'row keys id; relationships none; included none',
    );
    expect(shapeOf({ data: [] })).toBe('no rows');
    expect(shapeOf(null)).toBe('no rows');
  });
});

/**
 * Answers by path, as fixture bodies: every request is recorded. Ids and
 * names are invented.
 */
type Answers = Readonly<
  Record<string, (url: URL) => Readonly<{ body?: unknown; status?: number }>>
>;

const CONTENT = 'https://default.any-emea.prd.api.hbomax.com';

const session = (): HboSession => ({
  bearer: 'bearer',
  deviceId: 'device',
  hosts: {
    content: CONTENT,
    markers: 'https://busy.any-emea.prd.api.hbomax.com',
    users: 'https://default.beam-emea.prd.api.hbomax.com',
  },
  market: 'emea-gb',
  state: 'state',
});

const idsOf = (url: URL) =>
  (url.searchParams.get('filter[id]') ?? '').split(',');

const link = (id: string, type: string) => ({ data: { id, type } });

/**
 * The production answer of 3-4 Dec 2026 to `/content/videos` by id with
 * `include=season`: rows that link only their season, and the default
 * resources sent along, no season among them
 */
const linkingOnlySeasons = (ids: ReadonlyArray<string>) => ({
  data: ids.map((id) => ({
    attributes: { videoType: 'EPISODE' },
    id,
    relationships: {
      creditGroups: { data: [] },
      edit: link(`edit-${id}`, 'edit'),
      images: { data: [] },
      ratingDescriptors: { data: [] },
      ratings: { data: [] },
      season: link(`season-of-${id}`, 'season'),
    },
    type: 'video',
  })),
  included: [
    { attributes: {}, id: 'route-1', type: 'route' },
    { attributes: {}, id: 'image-1', type: 'image' },
    {
      attributes: {},
      id: 'rating-1',
      relationships: { contentRatingSystem: link('system-1', 'system') },
      type: 'contentRating',
    },
    { attributes: {}, id: 'descriptor-1', type: 'contentDescriptor' },
  ],
});

/** `/content/seasons` by id as JSON:API would send it (inferred: never seen) */
const seasonsLinkingShows = (url: URL) => ({
  data: idsOf(url).map((id) => ({
    attributes: { seasonNumber: 1 },
    id,
    relationships: { show: link(`show-of-${id}`, 'show') },
    type: 'season',
  })),
});

let calls: URL[];
let error: ReturnType<typeof vi.spyOn>;
let content: typeof import('./content');

const answering = (answers: Answers) => {
  vi.stubGlobal('fetch', async (input: string | URL) => {
    const url = new URL(String(input));
    calls.push(url);
    const answer = answers[url.pathname];
    const { body, status = 200 } = answer ? answer(url) : { status: 404 };
    return new Response(body === undefined ? '' : JSON.stringify(body), {
      headers: { 'content-type': 'application/json' },
      status,
    });
  });
};

const asked = (pathname: string) =>
  calls.filter((url) => url.pathname === pathname);

const videosById = {
  '/content/videos': (url: URL) => ({ body: linkingOnlySeasons(idsOf(url)) }),
};

const unpaced = async () => {};

beforeEach(async () => {
  calls = [];
  error = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  // Each test a fresh instance: what `/content/seasons` sends is logged once an instance
  vi.resetModules();
  content = await import('./content');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('placeSeasons', () => {
  const placeSeasons: typeof content.placeSeasons = (...args) =>
    content.placeSeasons(...args);

  it('places episodes that link only their season by asking the seasons by id', async () => {
    answering({
      ...videosById,
      '/content/seasons': (url) => ({ body: seasonsLinkingShows(url) }),
    });
    const placed = await placeSeasons(session(), ['ep-1', 'ep-2'], unpaced);
    expect(placed).toEqual({
      found: new Map([
        ['ep-1', 'show-of-season-of-ep-1'],
        ['ep-2', 'show-of-season-of-ep-2'],
      ]),
      ok: true,
    });
    const [seasons] = asked('/content/seasons');
    expect(seasons?.searchParams.get('filter[id]')).toBe(
      'season-of-ep-1,season-of-ep-2',
    );
    expect(error).not.toHaveBeenCalled();
  });

  // The safety net: the night falls back to asking about every title
  it('fails as changed, logging the seasons’ keys once, when no season links its show', async () => {
    answering({
      ...videosById,
      '/content/seasons': (url) => ({
        body: {
          data: idsOf(url).map((id) => ({
            attributes: { name: 'A season' },
            id,
            relationships: { images: { data: [] } },
            type: 'season',
          })),
        },
      }),
    });
    for (const ids of [['ep-1'], ['ep-2']]) {
      expect(await placeSeasons(session(), ids, unpaced)).toEqual({
        ok: false,
        reason: 'changed',
      });
    }
    expect(error).toHaveBeenCalledTimes(1);
    const [line] = error.mock.calls[0] ?? [];
    expect(line).toBe(
      '[HBO MAX SYNC] /content/seasons places no season in a show: row keys attributes,id,relationships,type; relationships images; included none',
    );
    expect(line).not.toMatch(/ep-1|season-of|A season/);
  });

  it.each([
    ['refused', 404, 'read-failed'],
    ['down', 503, 'unavailable'],
  ] as const)(
    'fails as it came, logging once, when the seasons’ request is %s',
    async (_, status, reason) => {
      answering({
        ...videosById,
        '/content/seasons': () => ({ status }),
      });
      for (const ids of [['ep-1'], ['ep-2']]) {
        expect(await placeSeasons(session(), ids, unpaced)).toEqual({
          ok: false,
          reason,
        });
      }
      expect(error).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledWith(
        `[HBO MAX SYNC] /content/seasons places no season in a show: the request failed (${reason})`,
      );
    },
  );

  // A filter it ignores, or seasons it doesn't know: the seasons' line, not
  // the episodes', says what came back
  it.each([
    ['no rows', () => ({ data: [] }), 'no rows'],
    [
      'other seasons',
      () => ({
        data: [
          {
            id: 'season-elsewhere',
            relationships: { show: link('show-elsewhere', 'show') },
            type: 'season',
          },
        ],
      }),
      'row keys id,relationships,type; relationships show; included none',
    ],
  ] as const)(
    'fails as changed, logging once, when the seasons answer %s',
    async (_, body, shape) => {
      answering({
        ...videosById,
        '/content/seasons': () => ({ body: body() }),
      });
      expect(await placeSeasons(session(), ['ep-1'], unpaced)).toEqual({
        ok: false,
        reason: 'changed',
      });
      expect(error).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledWith(
        `[HBO MAX SYNC] /content/seasons places no season in a show: ${shape}`,
      );
    },
  );

  it('asks no season of an episode that links its own show', async () => {
    answering({
      '/content/videos': () => ({
        body: {
          data: [
            {
              id: 'ep-1',
              relationships: {
                season: link('season-1', 'season'),
                show: link('show-1', 'show'),
              },
            },
          ],
        },
      }),
    });
    expect(await placeSeasons(session(), ['ep-1'], unpaced)).toEqual({
      found: new Map([['ep-1', 'show-1']]),
      ok: true,
    });
    expect(asked('/content/seasons')).toEqual([]);
  });

  it('paces every request, the seasons’ too', async () => {
    answering({
      ...videosById,
      '/content/seasons': (url) => ({ body: seasonsLinkingShows(url) }),
    });
    let paced = 0;
    await placeSeasons(session(), ['ep-1'], async () => {
      paced += 1;
    });
    expect(paced).toBe(calls.length);
    expect(paced).toBe(2);
  });

  // Ids go into the query unencoded: anything else is never asked
  it('never asks a season id that isn’t URL-safe', async () => {
    answering({
      '/content/seasons': (url) => ({ body: seasonsLinkingShows(url) }),
      '/content/videos': () => ({
        body: {
          data: [
            { id: 'ep-1', relationships: { season: link('a&b=c', 'season') } },
            {
              id: 'ep-2',
              relationships: { season: link('season-2', 'season') },
            },
          ],
        },
      }),
    });
    expect(await placeSeasons(session(), ['ep-1', 'ep-2'], unpaced)).toEqual({
      found: new Map([['ep-2', 'show-of-season-2']]),
      ok: true,
    });
    expect(asked('/content/seasons')[0]?.searchParams.get('filter[id]')).toBe(
      'season-2',
    );
  });
});

describe('nameVideos', () => {
  /** Naming's answer: rows that link only their season, no show sent along */
  const namingOnlySeasons = (url: URL) => {
    const body = linkingOnlySeasons(idsOf(url));
    return {
      body: {
        ...body,
        data: body.data.map((row) => ({
          ...row,
          attributes: {
            episodeNumber: 1,
            name: `Episode ${row.id}`,
            seasonNumber: 1,
            videoType: 'EPISODE',
          },
        })),
      },
    };
  };
  const showNames = (url: URL) => ({
    body: {
      data: idsOf(url).map((id) => ({
        attributes: { name: `Name of ${id}` },
        id,
        type: 'show',
      })),
    },
  });

  it('names a video that links only its season by its season’s show', async () => {
    answering({
      '/content/seasons': (url) => ({ body: seasonsLinkingShows(url) }),
      '/content/shows': showNames,
      '/content/videos': namingOnlySeasons,
    });
    const named = await content.nameVideos(session(), ['ep-1'], unpaced);
    expect(named.ok && named.videos.get('ep-1')?.showName).toBe(
      'Name of show-of-season-of-ep-1',
    );
  });

  it('asks no season of a video the catalogue placed', async () => {
    answering({
      '/content/shows': showNames,
      '/content/videos': namingOnlySeasons,
    });
    const named = await content.nameVideos(
      session(),
      ['ep-1'],
      unpaced,
      new Map([['ep-1', 'show-1']]),
    );
    expect(named.ok && named.videos.get('ep-1')?.showName).toBe(
      'Name of show-1',
    );
    expect(asked('/content/seasons')).toEqual([]);
  });

  // Naming worked before the seasons were asked: a failed lookup leaves
  // the video showless, as then, rather than fail the page
  it('leaves a video showless when its season can’t be placed', async () => {
    answering({
      '/content/seasons': () => ({ status: 404 }),
      '/content/videos': namingOnlySeasons,
    });
    const named = await content.nameVideos(session(), ['ep-1'], unpaced);
    expect(named).toEqual({
      ok: true,
      videos: new Map([
        [
          'ep-1',
          {
            episodeNumber: 1,
            name: 'Episode ep-1',
            seasonNumber: 1,
            showName: null,
            videoType: 'EPISODE',
          },
        ],
      ]),
    });
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('is signed out when the seasons’ lookup refuses the bearer', async () => {
    answering({
      '/content/seasons': () => ({
        body: { errors: [{ code: 'invalid.token' }] },
        status: 400,
      }),
      '/content/videos': namingOnlySeasons,
    });
    expect(await content.nameVideos(session(), ['ep-1'], unpaced)).toEqual({
      ok: false,
      reason: 'signed-out',
    });
    // A session's end is no news about the seasons' shape
    expect(error).not.toHaveBeenCalled();
  });
});
