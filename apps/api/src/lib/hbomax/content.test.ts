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
 * The production answer of 3-4 Dec 2026 to `/content/videos` by id:
 * rows that link only their season, no show sent along
 */
const linkingOnlySeasons = (ids: ReadonlyArray<string>) => ({
  data: ids.map((id) => ({
    attributes: {
      episodeNumber: 1,
      name: `Episode ${id}`,
      seasonNumber: 1,
      videoType: 'EPISODE',
    },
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
  ],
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

const unpaced = async () => {};

beforeEach(async () => {
  calls = [];
  error = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  // Each test a fresh instance: shape errors are logged once an instance
  vi.resetModules();
  content = await import('./content');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('listShowsPageOf', () => {
  it('lists shows with their names and season ids', async () => {
    answering({
      '/content/shows': () => ({
        body: {
          data: [
            {
              attributes: { name: 'Succession', showType: 'SERIES' },
              id: 'show-1',
              relationships: {
                seasons: {
                  data: [
                    { id: 'season-1', type: 'season' },
                    { id: 'season-2', type: 'season' },
                  ],
                },
              },
              type: 'show',
            },
          ],
          meta: { totalPages: 3 },
        },
      }),
    });
    const listPage = content.listShowsPageOf(session());
    expect(await listPage('SERIES', 1)).toEqual({
      ok: true,
      shows: [
        {
          id: 'show-1',
          name: 'Succession',
          seasons: ['season-1', 'season-2'],
        },
      ],
      totalPages: 3,
    });
    const [req] = asked('/content/shows');
    expect(req?.searchParams.get('filter[showType]')).toBe('SERIES');
    expect(req?.searchParams.get('page[size]')).toBe('20');
    expect(error).not.toHaveBeenCalled();
  });

  // The safety net: a changed shows listing with no seasons fails fast and logs once
  it('fails as changed, logging once, when no show on a non-empty page carries seasons', async () => {
    answering({
      '/content/shows': () => ({
        body: {
          data: [
            {
              attributes: { name: 'Succession' },
              id: 'show-1',
              relationships: { images: { data: [] } },
              type: 'show',
            },
          ],
          meta: { totalPages: 1 },
        },
      }),
    });
    const listPage = content.listShowsPageOf(session());
    expect(await listPage('SERIES', 1)).toEqual({
      ok: false,
      reason: 'changed',
    });
    expect(await listPage('MINISERIES', 1)).toEqual({
      ok: false,
      reason: 'changed',
    });
    expect(error).toHaveBeenCalledTimes(1);
    const [line] = error.mock.calls[0] ?? [];
    expect(line).toBe(
      '[HBO MAX SYNC] /content/shows links no season: row keys attributes,id,relationships,type; relationships images; included none',
    );
    expect(line).not.toMatch(/show-1|Succession/);
  });

  it('handles an empty show type cleanly', async () => {
    answering({
      '/content/shows': () => ({ body: { data: [], meta: { totalPages: 0 } } }),
    });
    const listPage = content.listShowsPageOf(session());
    expect(await listPage('MINISERIES', 1)).toEqual({
      ok: true,
      shows: [],
      totalPages: 0,
    });
    expect(error).not.toHaveBeenCalled();
  });
});

describe('nameVideos', () => {
  const namingOnlySeasons = (url: URL) => ({
    body: linkingOnlySeasons(idsOf(url)),
  });
  const showNames = (url: URL) => ({
    body: {
      data: idsOf(url).map((id) => ({
        attributes: { name: `Name of ${id}` },
        id,
        type: 'show',
      })),
    },
  });

  it('names an uncatalogued episode via its watch route, once per season', async () => {
    answering({
      '/cms/routes/video/watch/ep-1': () => ({
        body: {
          data: { id: 'route-1', type: 'route' },
          included: [
            {
              id: 'ep-1',
              relationships: { show: link('show-of-ep-1', 'show') },
              type: 'video',
            },
            {
              attributes: { name: 'Athletes To Watch' },
              id: 'show-of-ep-1',
              type: 'show',
            },
          ],
        },
      }),
      '/content/videos': () => ({
        body: {
          data: [
            {
              attributes: {
                episodeNumber: 1,
                name: 'Episode ep-1',
                seasonNumber: 1,
                videoType: 'EPISODE',
              },
              id: 'ep-1',
              relationships: { season: link('shared-season', 'season') },
              type: 'video',
            },
            {
              attributes: {
                episodeNumber: 2,
                name: 'Episode ep-2',
                seasonNumber: 1,
                videoType: 'EPISODE',
              },
              id: 'ep-2',
              relationships: { season: link('shared-season', 'season') },
              type: 'video',
            },
          ],
          included: [],
        },
      }),
    });
    const named = await content.nameVideos(
      session(),
      ['ep-1', 'ep-2'],
      unpaced,
    );
    expect(named.ok && named.videos.get('ep-1')?.showName).toBe(
      'Athletes To Watch',
    );
    expect(named.ok && named.videos.get('ep-2')?.showName).toBe(
      'Athletes To Watch',
    );
    expect(
      calls.filter((u) => u.pathname.startsWith('/cms/routes/video/watch/')),
    ).toHaveLength(1);
    expect(asked('/content/shows')).toEqual([]);
    // Answered: a season busy on an earlier run is no longer
    expect(named.ok && named.answered).toEqual(['shared-season']);
  });

  it('uses known show names without calling /content/shows or watch routes', async () => {
    answering({
      '/content/videos': namingOnlySeasons,
    });
    const named = await content.nameVideos(
      session(),
      ['ep-1'],
      unpaced,
      new Map([['ep-1', 'show-1']]),
      new Map([['show-1', 'Succession']]),
    );
    expect(named.ok && named.videos.get('ep-1')?.showName).toBe('Succession');
    expect(asked('/content/shows')).toEqual([]);
    expect(calls.filter((u) => u.pathname.startsWith('/cms/routes/'))).toEqual(
      [],
    );
  });

  it('asks /content/shows when placed by catalogue without a cached show name', async () => {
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
    expect(calls.filter((u) => u.pathname.startsWith('/cms/routes/'))).toEqual(
      [],
    );
  });

  // A failed watch-route fallback leaves the video showless rather than fail the page
  it('leaves a video showless when its watch route fails', async () => {
    answering({
      '/cms/routes/video/watch/ep-1': () => ({ status: 404 }),
      '/content/videos': namingOnlySeasons,
    });
    const named = await content.nameVideos(session(), ['ep-1'], unpaced);
    expect(named).toEqual({
      answered: [],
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

  // Busy is the service, not the route: the read stops and tries again
  // later, never a showless episode that reads as a changed reader. The
  // season is the busy title: its episodes share the one lookup
  it('is busy on the season when its watch route is down, without the routeless alarm', async () => {
    answering({
      '/cms/routes/video/watch/ep-1': () => ({ status: 503 }),
      '/content/videos': namingOnlySeasons,
    });
    expect(
      await content.nameVideos(session(), ['ep-1'], unpaced),
    ).toMatchObject({
      busy: ['season-of-ep-1'],
      ok: false,
      reason: 'unavailable',
    });
    expect(error).not.toHaveBeenCalled();
  });

  // Busy run after run: its plays are left out, as an id the catalogue
  // lost is, so one broken route can't hold the sync up for good
  it('leaves out a season the sync reads past when its watch route is busy again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    answering({
      '/cms/routes/video/watch/ep-1': () => ({ status: 503 }),
      '/content/videos': namingOnlySeasons,
    });
    const named = await content.nameVideos(
      session(),
      ['ep-1'],
      unpaced,
      new Map(),
      new Map(),
      new Set(['season-of-ep-1']),
    );
    expect(named).toEqual({ answered: [], ok: true, videos: new Map() });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('season-of-ep-1'),
    );
    expect(error).not.toHaveBeenCalled();
  });

  it('is signed out when the watch route refuses the bearer', async () => {
    answering({
      '/cms/routes/video/watch/ep-1': () => ({
        body: { errors: [{ code: 'invalid.token' }] },
        status: 400,
      }),
      '/content/videos': namingOnlySeasons,
    });
    expect(await content.nameVideos(session(), ['ep-1'], unpaced)).toEqual({
      ok: false,
      reason: 'signed-out',
    });
    expect(error).not.toHaveBeenCalled();
  });
});
