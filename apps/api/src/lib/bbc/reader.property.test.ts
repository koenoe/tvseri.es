import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { secretFromCookies } from '@/lib/connections/jar';
import type { ReadFailure } from '@/lib/connections/reader';

import type { ActivityPlay } from './activity';
import type { BbcEpisode } from './iplayer';
import { bbcReader } from './reader';

/**
 * The reader's own rules over generated pages: the BBC's activity, its
 * catalogue and /programmes stand in, each answering as the run says.
 */

const state = vi.hoisted(() => ({
  catalogue: 'ok' as 'ok' | 'unavailable',
  invalid: 0,
  known: new Map<string, unknown>(),
  plays: [] as unknown[],
  programmes: new Map<string, unknown>(),
}));

vi.mock('./activity', async (original) => ({
  ...(await original<typeof import('./activity')>()),
  readActivityPage: async () =>
    state.plays.length + state.invalid === 0
      ? { end: true, invalid: 0, ok: true, plays: [], total: 0 }
      : {
          end: false,
          invalid: state.invalid,
          ok: true,
          plays: state.plays,
          total: null,
        },
}));
vi.mock('./profile', () => ({
  readActiveProfile: async () => ({
    ok: true,
    profile: { id: 'default', name: null },
  }),
}));
vi.mock('./iplayer', async (original) => ({
  ...(await original<typeof import('./iplayer')>()),
  readEpisodes: async (pids: ReadonlyArray<string>) =>
    state.catalogue === 'unavailable'
      ? { ok: false, reason: 'unavailable' }
      : {
          episodes: new Map(
            pids.flatMap((pid) =>
              state.known.has(pid) ? [[pid, state.known.get(pid)]] : [],
            ),
          ),
          ok: true,
        },
  readProgramme: async (pid: string) => state.programmes.get(pid) ?? 'unknown',
}));

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

const T0 = Date.parse('2026-11-01T20:00:00Z');

const episodeOf = (pid: string, n: number): BbcEpisode => ({
  durationSeconds: 3540,
  id: pid,
  parentPosition: n,
  subtitle: `Series 1: ${n}. Part ${n}`,
  title: 'Harbour Lights',
  tleoId: 'b0show',
});

/** Where a play's episode is known: iPlayer, /programmes, nowhere, or busy */
type Known = 'catalogue' | 'programmes' | 'unknown' | 'busy';

const playOf = (...known: ReadonlyArray<Known>) =>
  fc.record({
    finished: fc.boolean(),
    known: fc.constantFrom<Known>(...known),
    readPast: fc.boolean(),
  });

/** Pages of every mix, and long busy ones that pass the lookups' cap */
const playsArb = fc.oneof(
  fc.array(playOf('catalogue', 'catalogue', 'programmes', 'unknown', 'busy'), {
    maxLength: 8,
  }),
  fc.array(playOf('catalogue', 'unknown', 'busy', 'busy'), {
    maxLength: 14,
    minLength: 6,
  }),
);

describe('an iPlayer page (property)', () => {
  it('fails while anything that could answer later is busy, and otherwise leaves out only plays no catalogue knows', async () => {
    const opened = await bbcReader.open(secretFromCookies([]), 'default');
    if (!opened.ok) {
      throw new Error('not opened');
    }
    await fc.assert(
      fc.asyncProperty(
        playsArb,
        fc.nat({ max: 2 }),
        fc.constantFrom('ok' as const, 'ok' as const, 'unavailable' as const),
        async (plays, invalid, catalogue) => {
          state.catalogue = catalogue;
          state.invalid = invalid;
          state.known = new Map();
          state.programmes = new Map();
          state.plays = plays.map((play, at): ActivityPlay => {
            const pid = `m00${String(at).padStart(5, '0')}`;
            if (play.known === 'catalogue') {
              state.known.set(pid, episodeOf(pid, at + 1));
            } else if (play.known === 'programmes') {
              state.programmes.set(pid, episodeOf(pid, at + 1));
            } else if (play.known === 'busy') {
              state.programmes.set(pid, 'unavailable');
            }
            return {
              action: play.finished ? 'ended' : 'paused',
              live: false,
              offset: play.finished ? 3540 : 600,
              pid,
              versionPid: null,
              watchedAt: T0 - at * 60_000,
            };
          });
          const readPast = new Set(
            plays.flatMap((play, at) =>
              play.readPast ? [`m00${String(at).padStart(5, '0')}`] : [],
            ),
          );
          const read = await opened.session.readPage(0, {
            hasTime: () => true,
            readPast,
          });
          const pidAt = (at: number) => `m00${String(at).padStart(5, '0')}`;
          const busy = plays.flatMap((play, at) =>
            play.known === 'busy' && !play.readPast ? [pidAt(at)] : [],
          );
          // /programmes is asked four at a time for what iPlayer doesn't
          // know, and no more once three are busy: the busy ones asked are
          // named, and only what answered counts as answered
          const named: string[] = [];
          const answered: string[] = [];
          const missing = plays.flatMap((play, at) =>
            play.known === 'catalogue' ? [] : [{ at, play }],
          );
          for (let from = 0; from < missing.length; from += 4) {
            for (const { at, play } of missing.slice(from, from + 4)) {
              if (play.known !== 'busy') {
                answered.push(pidAt(at));
              } else if (!play.readPast) {
                named.push(pidAt(at));
              }
            }
            if (named.length >= 3) {
              break;
            }
          }
          if (plays.length === 0 && invalid > 0) {
            expect(read).toEqual({ ok: false, reason: 'changed' });
            return;
          }
          if (plays.length > 0 && catalogue === 'unavailable') {
            expect((read as ReadFailure).reason).toBe('unavailable');
            return;
          }
          if (busy.length > 0) {
            expect(read.ok).toBe(false);
            const failure = read as ReadFailure;
            expect(failure.reason).toBe('unavailable');
            expect(failure.busy).toEqual(named);
            return;
          }
          expect(read.ok && 'page' in read).toBe(true);
          if (!read.ok || !('page' in read)) {
            return;
          }
          const kept = plays.flatMap((play, at) =>
            play.known === 'catalogue' || play.known === 'programmes'
              ? [`m00${String(at).padStart(5, '0')}`]
              : [],
          );
          expect(read.page.entries.map(({ key }) => key)).toEqual(kept);
          // What /programmes answered (an episode, or that it knows none):
          // such a title is busy no more
          expect(read.page.answered ?? []).toEqual(answered);
          for (const entry of read.page.entries) {
            const at = Number(entry.key.slice(3));
            expect(entry.unfinished === true).toBe(!plays[at]?.finished);
          }
          // A page of plays, watched or not, is never the end
          expect(read.page.more ?? false).toBe(plays.length + invalid > 0);
        },
      ),
    );
  });
});
