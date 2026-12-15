import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { secretFromCookies } from '@/lib/connections/jar';
import type {
  HistoryEntry,
  HistorySession,
  PageCursor,
  PageRead,
  ReadFailure,
} from '@/lib/connections/reader';
import { setCacheItem } from '@/lib/db/cache';
import { db } from '../../../test/db';
import {
  type FakeParamount,
  fakeParamount,
  MEMBER_ID,
  PX_BLOCK,
  paramountJar,
} from '../../../test/fakeParamount';
import { paramountReader } from './reader';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', async (original) => ({
  ...(await original<typeof import('@/lib/connections/pace')>()),
  createPacer: () => async () => {},
}));

const DAY = 86_400_000;
const NOW = Date.parse('2026-11-30T22:00:00Z');
const SECRET = secretFromCookies(paramountJar());
const PROFILE = String(MEMBER_ID);

let paramount: FakeParamount;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  paramount = fakeParamount();
  vi.stubGlobal('fetch', paramount.fetch);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('paramountReader.link', () => {
  it('stores the jar and the active profile’s user id', async () => {
    expect(await paramountReader.link(paramountJar())).toEqual({
      latest: null,
      ok: true,
      profileId: PROFILE,
      profileName: 'Alex',
      secret: SECRET,
      total: null,
    });
  });

  // Verified anonymously: 200, `success`, no profiles, no active profile
  it('takes a profile answer without profiles as signed out', async () => {
    expect(await paramountReader.link(paramountJar('expired'))).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('reads an answer with profiles but no active one as changed', async () => {
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname === '/user-profile/xhr/user/',
      status: 200,
      text: JSON.stringify({ profiles: [{ userId: 1 }], success: true }),
    });
    expect(await paramountReader.link(paramountJar())).toEqual({
      ok: false,
      reason: 'changed',
    });
  });

  it('reads a bot check as busy, never as signed out', async () => {
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname === '/user-profile/xhr/user/',
      status: 403,
      text: PX_BLOCK,
    });
    expect(await paramountReader.link(paramountJar())).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('bot check'),
    );
  });

  it('reads a bot check page served as a 200 as busy too', async () => {
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname === '/user-profile/xhr/user/',
      status: 200,
      text: '<html><div id="px-captcha"></div></html>',
    });
    expect(await paramountReader.link(paramountJar())).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('reads any other 403 as a failed read, never as signed out', async () => {
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname === '/user-profile/xhr/user/',
      status: 403,
      text: 'Forbidden',
    });
    expect(await paramountReader.link(paramountJar())).toEqual({
      ok: false,
      reason: 'read-failed',
    });
  });
});

type ReadAll =
  | Readonly<{ entries: HistoryEntry[]; invalid: number; ok: true }>
  | ReadFailure;

/** Every page of a run, over as many steps as it takes, as the sync reads them */
const readAll = async (
  options: Readonly<{
    profileId?: string;
    readPast?: ReadonlySet<string>;
    secret?: string;
    stopBefore?: number | null;
  }> = {},
): Promise<ReadAll> => {
  const {
    profileId = PROFILE,
    readPast,
    secret = SECRET,
    stopBefore,
  } = options;
  const entries: HistoryEntry[] = [];
  let invalid = 0;
  let page = 0;
  let cursor: PageCursor | null | undefined;
  steps: for (let step = 0; step < 10; step++) {
    const opened = await paramountReader.open(secret, profileId);
    if (!opened.ok) {
      return opened;
    }
    const session: HistorySession = opened.session;
    for (;;) {
      const read: PageRead | ReadFailure = await session.readPage(page, {
        from: cursor,
        hasTime: () => true,
        readPast,
        stopBefore,
      });
      if (!read.ok) {
        return read;
      }
      if ('walking' in read) {
        continue steps;
      }
      entries.push(...read.page.entries);
      invalid += read.page.invalid;
      if (!read.page.more || !read.next) {
        return { entries, invalid, ok: true };
      }
      cursor = read.next;
      page += 1;
    }
  }
  throw new Error('never read to the end');
};

const callsTo = (pattern: RegExp, from = 0) =>
  paramount.state.calls
    .slice(from)
    .filter(({ pathname }) => pattern.test(pathname)).length;

/** Tulsa King: two episodes finished, one stopped halfway, one never played */
const seedHistory = () => {
  paramount.addShow('tulsa-king', 'Tulsa King', 4);
  paramount.addShow('lioness', 'Lioness', 8);
  paramount.state.films.push('film-a', 'film-b');
  paramount.play('tulsa-king-e1', 2700, NOW - 3 * DAY);
  paramount.play('tulsa-king-e2', 2440, NOW - 2 * DAY);
  paramount.play('tulsa-king-e3', 1350, NOW - DAY);
  paramount.play('film-b', 5000, NOW - 4 * DAY);
};

describe('paramountReader.open', () => {
  it('refuses a session that now reads another profile, keeping a renewal', async () => {
    paramount.state.renewProfile = 'renewed-session';
    paramount.state.profile.userId = MEMBER_ID + 1;
    const opened = await paramountReader.open(SECRET, PROFILE);
    expect(opened).toMatchObject({ ok: false, reason: 'profile-changed' });
    expect(!opened.ok && opened.secret).toContain('renewed-session');
  });

  it('reads a signed-out session as signed out', async () => {
    expect(
      await paramountReader.open(
        secretFromCookies(paramountJar('expired')),
        PROFILE,
      ),
    ).toEqual({ ok: false, reason: 'signed-out' });
  });

  it('keeps a session cookie an answer renews', async () => {
    paramount.state.renewProfile = 'renewed-session';
    const opened = await paramountReader.open(SECRET, PROFILE);
    expect(opened.ok && opened.session.secret).toContain('renewed-session');
  });
});

describe('a Paramount+ history', () => {
  it('lists every started episode, dated, newest first, by the shared finished rule', async () => {
    seedHistory();
    const read = await readAll();
    expect(read).toEqual({
      entries: [
        {
          key: 'tulsa-king-e3',
          row: {
            episode: 3,
            index: 0,
            season: 1,
            title: 'Tulsa King',
            watchedAt: NOW - DAY,
            watchProvider: 'Paramount Plus',
          },
          unfinished: true,
          watchedAt: NOW - DAY,
        },
        {
          // 2440 of 2700 s: past 90 %, the credits
          key: 'tulsa-king-e2',
          row: expect.objectContaining({ episode: 2, season: 1 }),
          watchedAt: NOW - 2 * DAY,
        },
        {
          key: 'tulsa-king-e1',
          row: expect.objectContaining({ episode: 1, index: 2 }),
          watchedAt: NOW - 3 * DAY,
        },
        // A film is counted, never written
        { key: 'film-b', row: null, watchedAt: NOW - 4 * DAY },
      ],
      invalid: 0,
      ok: true,
    });
  });

  it('lists the market once a day for every member, and reads each show’s episodes once', async () => {
    seedHistory();
    await readAll();
    const from = paramount.state.calls.length;
    await readAll();
    expect(callsTo(/^\/carousels\//, from)).toBe(0);
    expect(callsTo(/\/xhr\/episodes\//, from)).toBe(0);
  });

  it('reads a show’s episodes again for an episode its stored list lacks', async () => {
    seedHistory();
    await readAll();
    vi.setSystemTime(NOW + 7 * 3_600_000);
    paramount.state.shows[0]?.episodes.push({
      episode: '5',
      id: 'tulsa-king-e5',
      runtime: 2700,
      season: '1',
      title: 'Tulsa King 5',
    });
    paramount.play('tulsa-king-e5', 2700, NOW + 6 * 3_600_000);
    const from = paramount.state.calls.length;
    const read = await readAll();
    expect(read.ok && read.entries[0]).toMatchObject({
      key: 'tulsa-king-e5',
      row: expect.objectContaining({ episode: 5 }),
    });
    expect(callsTo(/\/xhr\/episodes\//, from)).toBe(1);
  });

  it('names nothing before the cut-off, yet hands out a play to end on', async () => {
    seedHistory();
    const read = await readAll({ stopBefore: NOW - 1.5 * DAY });
    expect(read.ok && read.entries.map(({ key, row }) => [key, !!row])).toEqual(
      [
        ['tulsa-king-e3', true],
        ['tulsa-king-e2', false],
        ['tulsa-king-e1', false],
        ['film-b', false],
      ],
    );
  });

  it('leaves out a started episode the service doesn’t date, counted', async () => {
    seedHistory();
    paramount.play('tulsa-king-e4', 600, 0);
    const read = await readAll();
    expect(read).toMatchObject({ invalid: 1, ok: true });
    expect(read.ok && read.entries).toHaveLength(4);
  });

  it('reads every started episode undated as a changed date query, never as no history', async () => {
    paramount.addShow('tulsa-king', 'Tulsa King', 2);
    paramount.state.films.push('film-a');
    paramount.play('tulsa-king-e1', 2700, 0);
    paramount.play('tulsa-king-e2', 2700, 0);
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
  });

  it('fails as changed when the date query answers with errors', async () => {
    seedHistory();
    paramount.state.graphErrors.receiver = true;
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
  });

  it('fails as changed when the date query leaves a field out or answers null', async () => {
    seedHistory();
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname.includes('chromecast-receiver'),
      status: 200,
      text: JSON.stringify({
        data: { i0: { hasWatched: null, timestamp: null } },
      }),
    });
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
  });

  it('fails as changed when the show query answers with errors', async () => {
    seedHistory();
    paramount.state.graphErrors.shows = true;
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
  });

  it('reads a 400 GraphQL validation error as changed and logs the error code', async () => {
    seedHistory();
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname.includes('app-shell/graphql'),
      status: 400,
      text: JSON.stringify({
        errors: [
          {
            extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
            locations: [{ column: -1, line: -1 }],
            message: 'An internal error occurred',
          },
        ],
      }),
    });
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
    const lines = vi
      .mocked(console.error)
      .mock.calls.map((call) => call.join(' '));
    expect(lines).toContain(
      '[PARAMOUNT+ SYNC] app-shell rejected the query (400) (GRAPHQL_VALIDATION_FAILED)',
    );
  });

  it('batches show queries to 20 aliases per request', async () => {
    for (let i = 0; i < 25; i++) {
      paramount.addShow(`show-${i}`, `Show ${i}`, 2);
    }
    paramount.state.films.push('film-a');
    paramount.play('show-24-e1', 2700, NOW - DAY);
    const read = await readAll();
    expect(read.ok && read.entries.map(({ key }) => key)).toEqual([
      'show-24-e1',
    ]);
    expect(callsTo(/app-shell\/graphql/)).toBe(2);
  });

  // A page instead of the list's JSON (a region's or a VPN notice): the log
  // names the step and the page's title, never its body
  it('says which list answered with a page instead of JSON, and its title', async () => {
    seedHistory();
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname.includes('/loadmore/'),
      status: 200,
      text: '<html><head><title>Paramount+ is not available in your region</title></head><body>Hello Alex</body></html>',
    });
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
    const lines = vi
      .mocked(console.error)
      .mock.calls.map((call) => call.join(' '));
    expect(lines).toContain(
      '[PARAMOUNT+ SYNC] /carousels/collections/…/loadmore answered a page, not JSON (200): Paramount+ is not available in your region',
    );
    expect(lines.join(' ')).not.toContain('Alex');
  });

  it('says why the market’s listing was read as changed', async () => {
    seedHistory();
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname.includes('/configItems/'),
      status: 200,
      text: JSON.stringify({
        result: { data: [{ href: '/shows/tulsa-king/' }], total: 504 },
        success: true,
      }),
    });
    await readAll();
    const lines = vi
      .mocked(console.error)
      .mock.calls.map((call) => call.join(' '));
    expect(lines).toContain(
      '[PARAMOUNT+ SYNC] the shows listing ended at 1 of 504',
    );
  });

  // Older shows keep underscores in their slugs (blue_bloods, star_trek_voyager)
  it('reads a listing whose show slugs carry underscores', async () => {
    seedHistory();
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname.includes('/configItems/'),
      status: 200,
      text: JSON.stringify({
        result: {
          data: [
            { href: '/shows/blue_bloods/' },
            { href: '/shows/tulsa-king/' },
          ],
          total: 2,
        },
        success: true,
      }),
    });
    const read = await readAll();
    expect(read).not.toEqual({ ok: false, reason: 'changed' });
    expect(
      vi.mocked(console.error).mock.calls.map((call) => call.join(' ')),
    ).not.toContain(
      '[PARAMOUNT+ SYNC] a shows listing page held a link of another shape',
    );
  });

  it('fails as changed when a listing ends short of its total', async () => {
    seedHistory();
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname.includes('/configItems/'),
      status: 200,
      text: JSON.stringify({
        result: { data: [{ href: '/shows/tulsa-king/' }], total: 504 },
        success: true,
      }),
    });
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
  });

  // Stored before the show's title moved to the list's top: read again, never named ''
  it('names the plays of a stored episode list in another shape', async () => {
    seedHistory();
    paramount.play('lioness-e1', 2700, NOW - 2.5 * DAY);
    await readAll();
    await setCacheItem('paramount:episodes:en-gb:tulsa-king', {
      episodes: Object.fromEntries(
        ['1', '2', '3', '4'].map((episode) => [
          `tulsa-king-e${episode}`,
          {
            episode,
            runtime: 2700,
            season: '1',
            showTitle: 'Tulsa King',
            title: `Tulsa King ${episode}`,
          },
        ]),
      ),
      readAt: NOW,
    });
    const read = await readAll();
    expect(
      read.ok && read.entries.map(({ key, row }) => [key, row?.title ?? null]),
    ).toEqual([
      ['tulsa-king-e3', 'Tulsa King'],
      ['tulsa-king-e2', 'Tulsa King'],
      ['lioness-e1', 'Lioness'],
      ['tulsa-king-e1', 'Tulsa King'],
      ['film-b', null],
    ]);
  });

  it('names a show whose episode list gives no title by its slug', async () => {
    seedHistory();
    paramount.addShow('blue_bloods', '', 2);
    paramount.play('blue_bloods-e1', 2700, NOW - 0.5 * DAY);
    const read = await readAll();
    expect(read.ok && read.entries[0]).toEqual({
      guessed: true,
      key: 'blue_bloods-e1',
      row: expect.objectContaining({ episode: 1, title: 'Blue Bloods' }),
      watchedAt: NOW - 0.5 * DAY,
    });
  });

  // Every list without its title at once is the lists' shape changing, not
  // shows that lack one: as changed, not a review list of guesses
  it('fails as changed when no show on the page has a title in its list', async () => {
    paramount.addShow('tulsa-king', 'Tulsa King', 4);
    paramount.addShow('lioness', 'Lioness', 8);
    paramount.state.untitledLists.add('tulsa-king').add('lioness');
    paramount.state.films.push('film-a');
    paramount.play('tulsa-king-e1', 2700, NOW - 2 * DAY);
    paramount.play('lioness-e1', 2700, NOW - DAY);
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
  });

  it('fails as changed when three lists in a row come back without their title, beside a stored one with it', async () => {
    seedHistory();
    paramount.addShow('mayor', 'Mayor', 2);
    paramount.addShow('landman', 'Landman', 2);
    // Tulsa King's list stored with its title on an earlier sync
    await readAll();
    for (const slug of ['lioness', 'mayor', 'landman']) {
      paramount.state.untitledLists.add(slug);
      paramount.play(`${slug}-e1`, 2700, NOW - 0.2 * DAY);
    }
    paramount.play('tulsa-king-e4', 2700, NOW - 0.1 * DAY);
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
  });

  // A complete list is never read again for a missing episode, so one stored
  // in a glitch would fail the page every run for as long as it's kept
  it('reads a stored list without its title again once a while has passed', async () => {
    paramount.addShow('tulsa-king', 'Tulsa King', 4);
    paramount.addShow('lioness', 'Lioness', 8);
    paramount.state.untitledLists.add('tulsa-king').add('lioness');
    paramount.state.films.push('film-a');
    paramount.play('tulsa-king-e1', 2700, NOW - 2 * DAY);
    paramount.play('lioness-e1', 2700, NOW - DAY);
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
    paramount.state.untitledLists.clear();
    const soon = paramount.state.calls.length;
    vi.setSystemTime(NOW + 3_600_000);
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
    expect(callsTo(/\/xhr\/episodes\//, soon)).toBe(0);
    vi.setSystemTime(NOW + 7 * 3_600_000);
    const read = await readAll();
    expect(
      read.ok && read.entries.map(({ guessed, row }) => [row?.title, guessed]),
    ).toEqual([
      ['Lioness', undefined],
      ['Tulsa King', undefined],
    ]);
  });

  // Shows that really lack a title are read again each night: three of them
  // in a row are the same lists as before, not the lists' shape changing
  it('names shows without a title stored before by their slugs when read again', async () => {
    paramount.addShow('tulsa-king', 'Tulsa King', 4);
    paramount.state.films.push('film-a');
    paramount.play('tulsa-king-e1', 2700, NOW - 2 * DAY);
    for (const [at, slug] of ['mayor', 'landman', 'lioness'].entries()) {
      paramount.addShow(slug, '', 2);
      paramount.play(`${slug}-e1`, 2700, NOW - DAY - at * 3_600_000);
    }
    await readAll();
    expect((await readAll()).ok).toBe(true);
    vi.setSystemTime(NOW + 7 * 3_600_000);
    const from = paramount.state.calls.length;
    const read = await readAll();
    expect(callsTo(/\/xhr\/episodes\//, from)).toBe(3);
    expect(
      read.ok && read.entries.map(({ guessed, row }) => [row?.title, guessed]),
    ).toEqual([
      ['Mayor', true],
      ['Landman', true],
      ['Lioness', true],
      ['Tulsa King', undefined],
    ]);
  });

  it('names a show from its stored list when reading it again for its title is busy', async () => {
    seedHistory();
    paramount.addShow('blue_bloods', '', 2);
    paramount.play('blue_bloods-e1', 2700, NOW - 0.5 * DAY);
    await readAll();
    vi.setSystemTime(NOW + 7 * 3_600_000);
    const busy = {
      match: ({ pathname }: URL) => pathname.startsWith('/shows/blue_bloods/'),
      status: 503,
      text: '',
    };
    paramount.state.failNext.push(busy, busy);
    const read = await readAll();
    expect(read.ok && read.entries[0]).toMatchObject({
      guessed: true,
      key: 'blue_bloods-e1',
      row: expect.objectContaining({ title: 'Blue Bloods' }),
    });
  });

  it('names a play its stored list holds when the list read again leaves it out', async () => {
    seedHistory();
    paramount.addShow('blue_bloods', '', 2);
    paramount.play('blue_bloods-e1', 2700, NOW - 0.5 * DAY);
    await readAll();
    vi.setSystemTime(NOW + 7 * 3_600_000);
    paramount.state.unlisted.add('blue_bloods-e1');
    const from = paramount.state.calls.length;
    const read = await readAll();
    expect(callsTo(/^\/shows\/blue_bloods\//, from)).toBe(1);
    expect(read.ok && read.entries[0]).toMatchObject({
      guessed: true,
      key: 'blue_bloods-e1',
    });
  });

  it('keeps a stored title when the list read again for a new episode gives none', async () => {
    paramount.addShow('tulsa-king', 'Tulsa King', 4);
    paramount.state.films.push('film-a');
    paramount.play('tulsa-king-e1', 2700, NOW - 2 * DAY);
    await readAll();
    paramount.state.untitledLists.add('tulsa-king');
    paramount.state.shows[0]?.episodes.push({
      episode: '5',
      id: 'tulsa-king-e5',
      runtime: 2700,
      season: '1',
      title: 'Tulsa King 5',
    });
    vi.setSystemTime(NOW + 7 * 3_600_000);
    paramount.play('tulsa-king-e5', 2700, NOW + 6 * 3_600_000);
    const read = await readAll();
    expect(
      read.ok && read.entries.map(({ guessed, row }) => [row?.title, guessed]),
    ).toEqual([
      ['Tulsa King', undefined],
      ['Tulsa King', undefined],
    ]);
  });

  it('names one show without a title by its slug, alone on the page', async () => {
    paramount.addShow('blue_bloods', 'Blue Bloods', 2);
    paramount.state.untitledLists.add('blue_bloods');
    paramount.state.films.push('film-a');
    paramount.play('blue_bloods-e1', 2700, NOW - DAY);
    paramount.play('blue_bloods-e2', 2700, NOW - 0.5 * DAY);
    const read = await readAll();
    expect(read.ok && read.entries.map(({ guessed }) => guessed)).toEqual([
      true,
      true,
    ]);
  });

  it('leaves out a played video its show’s episode list doesn’t hold, and reads on', async () => {
    seedHistory();
    paramount.state.unlisted.add('tulsa-king-e3');
    const read = await readAll({ stopBefore: NOW - 1.5 * DAY });
    expect(read.ok && read.entries.map(({ key }) => key)).toEqual([
      'tulsa-king-e2',
      'tulsa-king-e1',
      'film-b',
    ]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('not in their show’s episode list'),
    );
  });

  it('leaves out a show whose episode list answers oddly, and fails as changed when three do', async () => {
    seedHistory();
    paramount.addShow('third', 'Third', 2);
    paramount.play('lioness-e1', 2700, NOW - 5 * DAY);
    paramount.play('third-e1', 2700, NOW - 6 * DAY);
    const odd = (slug: string) => ({
      match: ({ pathname }: URL) => pathname.startsWith(`/shows/${slug}/`),
      status: 200,
      text: JSON.stringify({ result: { data: [{}], total: 4 }, success: true }),
    });
    paramount.state.failNext.push(odd('tulsa-king'));
    const read = await readAll();
    expect(read.ok && read.entries.map(({ key }) => key)).toEqual([
      'film-b',
      'lioness-e1',
      'third-e1',
    ]);
    vi.setSystemTime(NOW + 7 * 3_600_000);
    paramount.state.failNext.push(
      odd('tulsa-king'),
      odd('lioness'),
      odd('third'),
    );
    // New episodes the stored lists lack: each list is read again
    for (const slug of ['lioness', 'third']) {
      const show = paramount.state.shows.find((each) => each.slug === slug);
      show?.episodes.push({
        episode: '20',
        id: `${slug}-e20`,
        runtime: 2700,
        season: '1',
        title: 'New',
      });
      paramount.play(`${slug}-e20`, 2700, NOW + 3_600_000);
    }
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
  });

  it('reads a bot check on the date query as busy', async () => {
    seedHistory();
    await readAll();
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname.includes('chromecast-receiver'),
      status: 403,
      text: PX_BLOCK,
    });
    expect(await readAll()).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('holds the page for a show whose episodes are busy, then reads past it', async () => {
    seedHistory();
    const busy = {
      match: ({ pathname }: URL) => pathname.startsWith('/shows/tulsa-king/'),
      status: 503,
      text: '',
    };
    paramount.state.failNext.push(busy, busy);
    expect(await readAll()).toEqual({
      busy: ['tulsa-king'],
      ok: false,
      reason: 'unavailable',
    });
    paramount.state.failNext.push(busy, busy);
    const read = await readAll({ readPast: new Set(['tulsa-king']) });
    expect(read.ok && read.entries.map(({ key }) => key)).toEqual(['film-b']);
  });

  it('names the shows after a busy one it reads past', async () => {
    seedHistory();
    paramount.play('lioness-e1', 2700, NOW - 5 * DAY);
    const busy = {
      match: ({ pathname }: URL) => pathname.startsWith('/shows/tulsa-king/'),
      status: 503,
      text: '',
    };
    paramount.state.failNext.push(busy, busy);
    const read = await readAll({ readPast: new Set(['tulsa-king']) });
    expect(read.ok && read.entries.map(({ key }) => key)).toEqual([
      'film-b',
      'lioness-e1',
    ]);
  });

  // A long show's list may not fit one cache item: this run still names it
  it('names a show whose episode list can’t be stored', async () => {
    seedHistory();
    const send = db.send.bind(db);
    vi.spyOn(db, 'send').mockImplementation(async (command) => {
      const { input } = command as {
        input: { Item?: { pk?: { S?: string } } };
      };
      if (input.Item?.pk?.S?.includes('paramount:episodes:')) {
        throw new Error('Item size has exceeded the maximum allowed size');
      }
      return send(command);
    });
    const read = await readAll();
    expect(read.ok && read.entries.map(({ key }) => key)).toEqual([
      'tulsa-king-e3',
      'tulsa-king-e2',
      'tulsa-king-e1',
      'film-b',
    ]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('episode list not stored'),
      expect.any(Error),
    );
  });

  // A bot check answers every show alike: no show is blamed, nor read past
  it('fails the page on a bot check over a show’s episodes, even one read past', async () => {
    seedHistory();
    paramount.state.failNext.push({
      match: ({ pathname }) => pathname.startsWith('/shows/tulsa-king/'),
      status: 403,
      text: PX_BLOCK,
    });
    expect(await readAll({ readPast: new Set(['tulsa-king']) })).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('reads no episode list for a page with nothing to name', async () => {
    seedHistory();
    const from = paramount.state.calls.length;
    const read = await readAll({ stopBefore: NOW });
    expect(read.ok && read.entries.every(({ row }) => row === null)).toBe(true);
    expect(callsTo(/\/xhr\/episodes\//, from)).toBe(0);
  });

  it('lets a kids profile read the market’s listing, never build it', async () => {
    seedHistory();
    await readAll();
    paramount.state.profile.profileType = 'KIDS';
    const from = paramount.state.calls.length;
    await readAll();
    expect(callsTo(/^\/carousels\//, from)).toBe(0);
  });
});
