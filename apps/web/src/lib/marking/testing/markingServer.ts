import type { EpisodeRef } from '@tvseri.es/schemas';
import { episodeCode, type LibraryIds } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { vi } from 'vitest';
import { viewerTimeZone } from '@/lib/format/viewerZone';
import { createMarkingCommands } from '../commands';
import {
  airedInSeason,
  airedRegularEpisodes,
  codeOf,
  parseCode,
  stopPlan,
} from '../progress';
import { createMarkingStore } from '../store';
import type { ToastInput } from '../toasts';
import type { SeasonInfo, SeriesBase, SeriesSeed } from '../types';
import { NOW, seasons as seasonsArb } from './arbitraries';

/**
 * A fake marking API for one show, with the marking commands over a store
 * seeded against it, for the commands' property tests.
 */

export const SERIES = 4242;

/** How the next server call ends */
export type Outcome = 'ok' | 'failed' | 'throws' | 'outdated' | 'partial';

type ServerRecord = Readonly<{ watchedAt: number; dateUnknown?: true }>;

export type Ref = EpisodeRef;

type When = Readonly<{
  kind: string;
  watchedAt?: number;
  dateUnknown?: true;
}>;

/**
 * The API for one show, by its rules: a mark clears the skip, a skip of an
 * episode TMDB doesn't list is refused, a scope mark writes only what is
 * open and answers with the scope's watched set, a whole-show unmark keeps
 * specials. Each call takes the next scripted outcome; a partial write
 * saves the first half of its episodes and says so.
 */
export function fakeServer(
  seasons: ReadonlyArray<SeasonInfo>,
  script: Outcome[],
  /**
   * Aired by the store's count but not yet by TMDB's air date, which the
   * API's scope mark reads (release day): the scope mark leaves them
   */
  notYet: ReadonlyArray<string> = [],
) {
  const watched = new Map<string, ServerRecord>();
  const skipped = new Set<string>();
  /** The `paused` pref: a stop, Keep or none */
  const prefs: { paused: string | null } = { paused: null };
  const shape = { seasons, skipped: [], watched: {} } as unknown as SeriesBase;
  const listed = new Set(
    seasons.flatMap((season) =>
      airedInSeason(shape, season.seasonNumber).map(codeOf),
    ),
  );
  let turn = 0;
  const next = (): Outcome => script[turn++ % script.length] ?? 'ok';
  const answer = <T>(
    write: (share: number) => T,
    partialOf: (saved: T) => Record<string, unknown>,
    canPart: boolean,
  ): Promise<unknown> => {
    const outcome = next();
    if (outcome === 'throws') {
      throw new Error('Failed to fetch');
    }
    if (outcome === 'outdated') {
      return Promise.reject(
        Object.assign(new Error('gone'), { name: 'UnrecognizedActionError' }),
      );
    }
    if (outcome === 'failed' || (outcome === 'partial' && !canPart)) {
      return Promise.resolve({ error: 'failed', ok: false });
    }
    if (outcome === 'partial') {
      const saved = write(0.5);
      return Promise.resolve({
        at: NOW,
        error: 'failed',
        ok: false,
        partial: partialOf(saved),
      });
    }
    return Promise.resolve({ at: NOW, data: write(1), ok: true });
  };
  const itemOf = (code: string) => ({
    ...parseCode(code)!,
    runtime: 30,
    ...watched.get(code)!,
  });
  const recordFor = (when: When): ServerRecord =>
    when.kind === 'unknown'
      ? { dateUnknown: true, watchedAt: NOW }
      : when.kind === 'date' || when.kind === 'restore'
        ? {
            watchedAt: when.watchedAt!,
            ...(when.dateUnknown ? { dateUnknown: true } : {}),
          }
        : { watchedAt: NOW };
  const scopeCodes = (seasonNumber?: number) =>
    seasonNumber === undefined
      ? airedRegularEpisodes(shape).map(codeOf)
      : airedInSeason(shape, seasonNumber).map(codeOf);

  const actions = {
    markEpisodes: (input: {
      episodes: ReadonlyArray<Ref & { when: When }>;
    }) => {
      // the action leaves out an episode that hasn't aired (a restore is
      // exempt): what it saved fails as a partial write
      const writable = input.episodes.filter(
        (e) => e.when.kind === 'restore' || listed.has(episodeCode(e)),
      );
      return answer(
        (share) => {
          const saved = writable.slice(0, Math.ceil(writable.length * share));
          for (const episode of saved) {
            const code = episodeCode(episode);
            watched.set(code, recordFor(episode.when));
            skipped.delete(code);
          }
          return { watched: saved.map((e) => itemOf(episodeCode(e))) };
        },
        (data) => ({ watched: data.watched }),
        true,
      ).then((result) =>
        (result as { ok: boolean }).ok &&
        writable.length < input.episodes.length
          ? {
              at: NOW,
              error: 'not-found',
              ok: false,
              partial: (result as { data: object }).data,
            }
          : result,
      );
    },
    markNextEpisode: vi.fn(),
    markScope: (input: { seasonNumber?: number; when: When }) =>
      answer(
        () => {
          const codes = scopeCodes(input.seasonNumber);
          for (const code of codes) {
            if (
              !watched.has(code) &&
              !skipped.has(code) &&
              !notYet.includes(code)
            ) {
              watched.set(code, recordFor(input.when));
            }
          }
          return {
            watched: [...watched.keys()]
              .filter((code) => {
                const ref = parseCode(code)!;
                return input.seasonNumber === undefined
                  ? codes.includes(code)
                  : ref.seasonNumber === input.seasonNumber;
              })
              .map(itemOf),
          };
        },
        () => ({}),
        false,
      ),
    removeFromInProgress: () => Promise.resolve({ data: null, ok: true }),
    restoreToInProgress: () => Promise.resolve({ data: null, ok: true }),
    setInList: () =>
      answer(
        () => null,
        () => ({}),
        false,
      ),
    // marks up to `upTo` (undated), the later ones off, then the stop, as
    // the write core sequences them; all or nothing here
    stopAt: (input: { upTo: Ref }) =>
      answer(
        () => {
          const plan = stopPlan(
            {
              ...shape,
              skipped: [...skipped],
              watched: Object.fromEntries(watched),
            } as unknown as SeriesBase,
            input.upTo,
          );
          for (const ref of plan.mark) {
            watched.set(codeOf(ref), recordFor({ kind: 'unknown' }));
          }
          for (const ref of plan.unmark) {
            watched.delete(codeOf(ref));
          }
          prefs.paused = 'stop';
          return {
            prefs: { paused: 'stop', skipped: [...skipped].sort() },
            unmarked: plan.unmark,
            watched: plan.mark.map((ref) => itemOf(codeOf(ref))),
          };
        },
        () => ({}),
        false,
      ),
    unmarkEpisodes: (input: { episodes: ReadonlyArray<Ref> }) =>
      answer(
        (share) => {
          const gone = input.episodes.slice(
            0,
            Math.ceil(input.episodes.length * share),
          );
          for (const episode of gone) {
            watched.delete(episodeCode(episode));
          }
          return gone;
        },
        (gone) => ({ unmarked: gone }),
        true,
      ),
    unmarkScope: (input: { seasonNumber?: number }) =>
      answer(
        () => {
          for (const code of [...watched.keys()]) {
            const ref = parseCode(code)!;
            if (
              input.seasonNumber === undefined
                ? ref.seasonNumber > 0
                : ref.seasonNumber === input.seasonNumber
            ) {
              watched.delete(code);
            }
          }
          return null;
        },
        () => ({}),
        false,
      ),
    updateSeriesPrefs: (
      _id: number,
      patch: {
        paused?: string | null;
        skip?: ReadonlyArray<string>;
        unskip?: ReadonlyArray<string>;
      },
    ) =>
      answer(
        () => {
          if (patch.paused !== undefined) {
            prefs.paused = patch.paused;
          }
          for (const code of patch.skip ?? []) {
            if (listed.has(code)) {
              skipped.add(code);
            }
          }
          for (const code of patch.unskip ?? []) {
            skipped.delete(code);
          }
          return {
            firstTrackingAnsweredAt: null,
            neverAskBefore: false,
            paused: prefs.paused,
            pausedAt: null,
            skipped: [...skipped].sort(),
          };
        },
        () => ({}),
        false,
      ),
  };
  return { actions, listed, prefs, skipped, watched };
}

export const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

export const seedOf = (seasons: ReadonlyArray<SeasonInfo>): SeriesSeed => ({
  fetchedAt: 1,
  over: false,
  seasons,
  seriesId: SERIES,
  status: {
    isFavorited: false,
    isWatchlisted: false,
    prefs: {
      firstTrackingAnsweredAt: null,
      neverAskBefore: false,
      skipped: [],
    },
  },
  watched: [],
});

/** Commands over a store seeded with `seed`, against a fake API */
export function harness(
  seed: SeriesSeed,
  script: Outcome[] = ['ok'],
  library?: LibraryIds,
) {
  const server = fakeServer(seed.seasons, script);
  for (const item of seed.watched ?? []) {
    server.watched.set(episodeCode(item), { watchedAt: item.watchedAt });
  }
  for (const code of seed.status?.prefs.skipped ?? []) {
    server.skipped.add(code);
  }
  const store = createMarkingStore();
  store.getState().seed(seed, 'seed');
  if (library) {
    store.getState().setLibrary({ ids: library, status: 'ready' });
  }
  const toasts: ToastInput[] = [];
  const calls: string[] = [];
  const actions = Object.fromEntries(
    Object.entries(server.actions).map(([name, action]) => [
      name,
      (...args: unknown[]) => {
        calls.push(name);
        return (action as (...rest: unknown[]) => unknown)(...args);
      },
    ]),
  );
  const commands = createMarkingCommands({
    actions: actions as never,
    isSignedIn: () => true,
    now: () => NOW,
    promptSignIn: () => {},
    store,
    timeZone: viewerTimeZone,
    toast: (toast) => toasts.push(toast),
  });
  return { calls, commands, server, store, toasts };
}

/** A show and the viewer's marks on it, as a seed */
export const seededShow = seasonsArb.chain((seasons) => {
  const aired = airedRegularEpisodes({ seasons } as SeriesBase).map(codeOf);
  const all = [
    ...aired,
    ...seasons.flatMap((season) =>
      airedInSeason({ seasons } as SeriesBase, season.seasonNumber)
        .map(codeOf)
        .filter((code) => code.startsWith('S00')),
    ),
  ];
  return fc
    .record({
      marks: fc.tuple(
        ...all.map(() => fc.constantFrom('watched', 'skipped', 'open')),
      ),
      unaired: fc.boolean(),
    })
    .map(({ marks, unaired }): SeriesSeed => {
      const base = seedOf(seasons);
      return {
        ...base,
        status: {
          ...base.status!,
          prefs: {
            ...base.status!.prefs,
            skipped: all.filter((_, i) => marks[i] === 'skipped'),
          },
        },
        watched: [
          ...all
            .filter((_, i) => marks[i] === 'watched')
            .map((code) => ({ ...parseCode(code)!, watchedAt: 1000 })),
          // a mark of an episode yet to air (before its premiere)
          ...(unaired
            ? [{ episodeNumber: 40, seasonNumber: 1, watchedAt: 1000 }]
            : []),
        ],
      };
    });
});
