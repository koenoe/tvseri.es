import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
  HistoryEntry,
  PageCursor,
  ServiceReader,
} from '@/lib/connections/reader';

import {
  APPLE_TV_PLUS_CHANNEL,
  FAKE_MEMBER_TOKEN,
  type FakeApple,
  type FakePlayEvent,
  fakeApple,
  fakeFetch,
  IPLAYER_CHANNEL,
} from '../../../test/fakeApple';
import { appleTvReader } from './reader';

/**
 * The reader over generated Apple histories: a shelf of the newest finished
 * plays (any app's, some slots filtered, some episodes reopened since),
 * older plays only on each show's episodes, hand marks, films, and plays
 * started but never watched. Read to the end, in one step or a new step per
 * page, it hands out each finished Apple TV+ play once, in an order the
 * sync's cut-off can stop on.
 */

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
}));

fc.configureGlobal({ numRuns: 150, seed: 20261130 });

const HOUR = 3_600_000;
const T0 = Date.parse('2026-11-01T20:00:00Z');
const SLOTS_PER_PAGE = 20;

const SHOWS = [
  { channel: APPLE_TV_PLUS_CHANNEL, id: 'umc.cmc.a', title: 'Severance' },
  { channel: APPLE_TV_PLUS_CHANNEL, id: 'umc.cmc.b', title: 'Slow Horses' },
  { channel: IPLAYER_CHANNEL, id: 'umc.cmc.c', title: 'Blue Lights' },
] as const;

type Play = Readonly<{
  kind: 'episode' | 'film' | 'mark' | 'started';
  reopened: boolean;
  show: 0 | 1 | 2;
}>;

const kindArb = fc.constantFrom<Play['kind']>(
  'episode',
  'episode',
  'episode',
  'film',
  'mark',
  'started',
);
const showArb = fc.constantFrom<Play['show']>(0, 1, 2);

type Generated = Readonly<{
  plays: ReadonlyArray<Play>;
  /** How many of the newest finished plays the shelf holds */
  cap: number;
  /** Shelf slots Apple filters, by position */
  gaps: ReadonlyArray<number>;
}>;

const generatedArb: fc.Arbitrary<Generated> = fc
  .array(
    fc.record({
      kind: kindArb,
      // About one in ten finished episodes reopened since
      reopened: fc.integer({ max: 9, min: 0 }).map((n) => n === 0),
      show: showArb,
    }),
    { maxLength: 70 },
  )
  .chain((plays) =>
    fc.record({
      cap: fc.integer({ max: plays.length, min: 0 }),
      gaps: fc.array(fc.integer({ max: 60, min: 0 }), { maxLength: 6 }),
      plays: fc.constant(plays),
    }),
  );

type Built = Readonly<{
  apple: FakeApple;
  /** Every play the reader should hand out, by key */
  expected: ReadonlyMap<
    string,
    Readonly<{ marked: boolean; watchedAt: number }>
  >;
}>;

/** Newest first: play `at` finished `at` hours before T0 */
const build = ({ cap, gaps, plays }: Generated): Built => {
  const apple = fakeApple();
  const episodeCount = new Map<number, number>();
  const finished: Array<{ id: string; at: number; channel: string }> = [];
  const later = T0 + 1000 * HOUR;
  plays.forEach((play, at) => {
    const show = SHOWS[play.show];
    const occurredAt = T0 - at * HOUR;
    if (play.kind === 'film') {
      const id = `film-${at}`;
      apple.films.set(id, {
        id,
        isWatched: true,
        playEvent: {
          channelId: show.channel,
          isDone: true,
          occurredAt,
        },
        title: `Film ${at}`,
      });
      finished.push({ at, channel: show.channel, id });
      return;
    }
    const number = (episodeCount.get(play.show) ?? 0) + 1;
    episodeCount.set(play.show, number);
    const id = `${show.id}-${number}`;
    const started = play.kind === 'started';
    const event: FakePlayEvent = {
      bundleId:
        play.kind === 'mark'
          ? 'uwl-cache-builder MarkEpisodeAsWatchedEvent'
          : 'com.apple.quad',
      channelId: show.channel,
      isDone: !started,
      occurredAt,
    };
    apple.episodes.set(id, {
      episodeNumber: number,
      id,
      isWatched: !started,
      // Reopened since it was finished: the event dates the reopening
      playEvent:
        play.reopened && !started
          ? { ...event, isDone: false, occurredAt: later + at }
          : event,
      seasonNumber: 1,
      showId: show.id,
      showTitle: show.title,
      title: `Part ${number}`,
    });
    if (!started) {
      finished.push({ at, channel: show.channel, id });
    }
  });

  // The shelf: the newest `cap` finished plays, some slots filtered
  const shelf: Array<string | null> = [];
  for (const play of finished.slice(0, cap)) {
    while (gaps.includes(shelf.length)) {
      shelf.push(null);
    }
    shelf.push(play.id);
  }
  apple.shelf = shelf;

  const isDone = (id: string) =>
    (apple.episodes.get(id) ?? apple.films.get(id))?.playEvent?.isDone ?? false;
  const onShelf = new Set(shelf.filter((id) => id !== null));
  const appleShows = new Set(
    [...onShelf].flatMap((id) => {
      const episode = apple.episodes.get(id);
      return episode?.playEvent?.channelId === APPLE_TV_PLUS_CHANNEL
        ? [episode.showId]
        : [];
    }),
  );

  const expected = new Map<string, { marked: boolean; watchedAt: number }>();
  shelf.forEach((id, slot) => {
    if (!id) {
      return;
    }
    const item = apple.episodes.get(id) ?? apple.films.get(id);
    const event = item?.playEvent;
    if (!event || event.channelId !== APPLE_TV_PLUS_CHANNEL) {
      return;
    }
    const marked = event.bundleId?.startsWith('uwl') ?? false;
    if (event.isDone) {
      expected.set(id, { marked, watchedAt: event.occurredAt });
      return;
    }
    // Reopened: dated by a finished neighbour on its page, if any
    const page = Math.floor(slot / SLOTS_PER_PAGE);
    const sameSlots = shelf
      .slice(page * SLOTS_PER_PAGE, (page + 1) * SLOTS_PER_PAGE)
      .filter((other): other is string => other !== null);
    const at = sameSlots.indexOf(id);
    const date = (other: string) =>
      (apple.episodes.get(other) ?? apple.films.get(other))?.playEvent
        ?.occurredAt ?? 0;
    const after = sameSlots.slice(0, at).filter(isDone).at(-1);
    const before = sameSlots.slice(at + 1).find(isDone);
    const watchedAt =
      after !== undefined
        ? Math.min(date(after), event.occurredAt)
        : before !== undefined
          ? date(before)
          : null;
    if (watchedAt !== null) {
      expected.set(id, { marked, watchedAt });
    }
  });
  for (const episode of apple.episodes.values()) {
    const event = episode.playEvent;
    if (
      !onShelf.has(episode.id) &&
      appleShows.has(episode.showId) &&
      episode.isWatched &&
      event?.isDone &&
      event.channelId === APPLE_TV_PLUS_CHANNEL
    ) {
      expected.set(episode.id, {
        marked: event.bundleId?.startsWith('uwl') ?? false,
        watchedAt: event.occurredAt,
      });
    }
  }
  return { apple, expected };
};

const open = async (reader: ServiceReader) => {
  const opened = await reader.open(FAKE_MEMBER_TOKEN, 'default');
  if (!opened.ok) {
    throw new Error(opened.reason);
  }
  return opened.session;
};

/** Every entry to the end; `stepPerPage`: a new session each page, as a resumed sync */
const readAll = async (stepPerPage: boolean) => {
  const entries: HistoryEntry[] = [];
  let session = await open(appleTvReader);
  let from: PageCursor | null | undefined;
  for (let page = 0; page < 100; page += 1) {
    if (stepPerPage && page > 0) {
      session = await open(appleTvReader);
    }
    const read = await session.readPage(page, { from, hasTime: () => true });
    if (!read.ok || 'walking' in read) {
      throw new Error(`no page: ${JSON.stringify(read)}`);
    }
    entries.push(...read.page.entries);
    if (read.page.entries.length === 0 && !read.page.more) {
      return entries;
    }
    from = read.next;
  }
  throw new Error('no end');
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the Apple TV reader (property)', () => {
  it('hands out each finished Apple TV+ play once, finished, dated, in an order every cut-off can stop on', async () => {
    await fc.assert(
      fc.asyncProperty(
        generatedArb,
        fc.boolean(),
        async (generated, stepPerPage) => {
          const { apple, expected } = build(generated);
          vi.stubGlobal('fetch', vi.fn(fakeFetch(apple)));
          const entries = await readAll(stepPerPage);

          const keys = entries.map(({ key }) => key);
          expect(new Set(keys).size).toBe(keys.length);
          expect(
            Object.fromEntries(
              entries.map((entry) => [
                entry.key,
                { marked: entry.marked === true, watchedAt: entry.watchedAt },
              ]),
            ),
          ).toEqual(Object.fromEntries(expected));
          for (const entry of entries) {
            expect(entry.unfinished).toBeUndefined();
            expect(entry.row === null).toBe(entry.key.startsWith('film-'));
          }

          // The sync stops at the first entry older than its cut-off: every
          // entry at or after any cut-off must come before that
          for (const cut of entries.map(({ watchedAt }) => watchedAt)) {
            const stop = entries.findIndex(({ watchedAt }) => watchedAt < cut);
            const read = stop === -1 ? entries : entries.slice(0, stop);
            const due = entries.filter(({ watchedAt }) => watchedAt >= cut);
            expect(read.length).toBe(due.length);
          }
        },
      ),
    );
  });
});
