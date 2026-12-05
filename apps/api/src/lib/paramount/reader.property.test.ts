import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { secretFromCookies } from '@/lib/connections/jar';
import type { HistoryEntry, PageCursor } from '@/lib/connections/reader';
import { db } from '../../../test/db';
import {
  type FakeParamount,
  fakeParamount,
  MEMBER_ID,
  paramountJar,
} from '../../../test/fakeParamount';
import { paramountReader } from './reader';

/**
 * Past bug d34170232: a show's episode list read again (for a new episode)
 * replaced the stored one, so an episode the site had withdrawn meanwhile
 * lost its name, and the play the member had already synced with it.
 */

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', async (original) => ({
  ...(await original<typeof import('@/lib/connections/pace')>()),
  createPacer: () => async () => {},
}));

const HOUR = 3_600_000;
const NOW = Date.parse('2026-11-30T22:00:00Z');
const SECRET = secretFromCookies(paramountJar());
const PROFILE = String(MEMBER_ID);
/** Finished: the fake's episodes run 2,700 seconds */
const DONE = 2700;

let paramount: FakeParamount;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Every page of one sync, as the sync loop steps through them */
const readAll = async (): Promise<ReadonlyArray<HistoryEntry>> => {
  const entries: HistoryEntry[] = [];
  let page = 0;
  let cursor: PageCursor | null | undefined;
  steps: for (let step = 0; step < 10; step++) {
    const opened = await paramountReader.open(SECRET, PROFILE);
    if (!opened.ok) {
      throw new Error(opened.reason);
    }
    for (;;) {
      const read = await opened.session.readPage(page, {
        from: cursor,
        hasTime: () => true,
      });
      if (!read.ok) {
        throw new Error(read.reason);
      }
      if ('walking' in read) {
        continue steps;
      }
      entries.push(...read.page.entries);
      if (!read.page.more || !read.next) {
        return entries;
      }
      cursor = read.next;
      page += 1;
    }
  }
  throw new Error('never read to the end');
};

const namesOf = (entries: ReadonlyArray<HistoryEntry>) =>
  new Map(
    entries.map(({ key, row }) => [
      key,
      row && `${row.title} ${row.season}x${row.episode}`,
    ]),
  );

describe('paramountReader’s episode lists (property)', () => {
  it('import-45: a play named once keeps its name on every later sync, whatever the list read again leaves out', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 6, min: 1 }),
        // Each later sync: episodes the site withdrew, a new episode played
        fc.array(fc.array(fc.nat({ max: 12 }), { maxLength: 3 }), {
          maxLength: 4,
          minLength: 1,
        }),
        async (first, syncs) => {
          db.reset();
          vi.setSystemTime(NOW);
          paramount = fakeParamount();
          vi.stubGlobal('fetch', paramount.fetch);
          // The market's listing as the site has it: more than one show, films
          paramount.addShow('lioness', 'Lioness', 8);
          paramount.state.films.push('film-a', 'film-b');
          const show = paramount.addShow('tulsa-king', 'Tulsa King', first);
          show.episodes.forEach(({ id }, at) => {
            paramount.play(id, DONE, NOW - (first - at) * HOUR);
          });

          const named = namesOf(await readAll());
          for (const [at, withdrawn] of syncs.entries()) {
            const now = NOW + (at + 1) * 7 * HOUR;
            vi.setSystemTime(now);
            for (const index of withdrawn) {
              const episode = show.episodes[index % show.episodes.length];
              if (episode) {
                paramount.state.unlisted.add(episode.id);
              }
            }
            // A play the stored list lacks: the list is read again
            const number = show.episodes.length + 1;
            show.episodes.push({
              episode: String(number),
              id: `tulsa-king-e${number}`,
              runtime: DONE,
              season: '1',
              title: `Tulsa King ${number}`,
            });
            paramount.play(`tulsa-king-e${number}`, DONE, now - HOUR);

            const names = namesOf(await readAll());
            for (const [key, name] of named) {
              expect(names.get(key)).toBe(name);
            }
            for (const [key, name] of names) {
              named.set(key, name);
            }
          }
        },
      ),
      { numRuns: 30, seed: 20261205 },
    );
  });
});
