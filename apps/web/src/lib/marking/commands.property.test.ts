import { episodeCode, type LibraryIds } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { createMarkingCommands } from './commands';
import {
  airedInSeason,
  airedRegularEpisodes,
  codeOf,
  parseCode,
} from './progress';
import { libraryAfter, withMembership } from './state';
import { createMarkingStore } from './store';
import { NOW, seasons as seasonsArb } from './testing/arbitraries';
import type { ToastInput } from './toasts';
import type {
  EpisodeCode,
  EpisodeRef,
  SeasonInfo,
  SeriesBase,
  SeriesSeed,
} from './types';
import type { WhenChoice } from './when';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

const SERIES = 4242;

/** How the next server call ends */
type Outcome = 'ok' | 'failed' | 'throws' | 'outdated' | 'partial';

type ServerRecord = Readonly<{ watchedAt: number; dateUnknown?: true }>;

type Ref = EpisodeRef;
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
function fakeServer(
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
        skip?: ReadonlyArray<string>;
        unskip?: ReadonlyArray<string>;
      },
    ) =>
      answer(
        () => {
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
            paused: null,
            pausedAt: null,
            skipped: [...skipped].sort(),
          };
        },
        () => ({}),
        false,
      ),
  };
  return { actions, listed, skipped, watched };
}

/** One thing the viewer does on the show page */
type Press =
  | Readonly<{ kind: 'toggle'; ref: Ref }>
  | Readonly<{ kind: 'markEpisode'; ref: Ref }>
  | Readonly<{
      kind: 'setWhen';
      refs: ReadonlyArray<Ref>;
      choice: WhenChoice | { kind: 'skip' } | { kind: 'unmark' };
    }>
  | Readonly<{ kind: 'scope'; seasonNumber?: number }>
  | Readonly<{ kind: 'seen' }>
  | Readonly<{ kind: 'upTo'; ref: Ref }>
  | Readonly<{ kind: 'next' }>
  | Readonly<{ kind: 'finishedItAll' }>
  | Readonly<{ kind: 'toastAction'; secondary: boolean }>
  | Readonly<{ kind: 'wait' }>;

const pressIn = (seasons: ReadonlyArray<SeasonInfo>): fc.Arbitrary<Press> => {
  const ref = fc.record({
    episodeNumber: fc.integer({ max: 12, min: 1 }),
    seasonNumber: fc.constantFrom(...seasons.map((s) => s.seasonNumber)),
  });
  const choice = fc.oneof(
    fc.constantFrom<Readonly<{ kind: 'now' | 'unknown' | 'skip' | 'unmark' }>>(
      { kind: 'now' },
      { kind: 'unknown' },
      { kind: 'skip' },
      { kind: 'unmark' },
    ),
    fc.constant({ kind: 'yesterday' as const }),
  );
  return fc.oneof(
    { arbitrary: fc.record({ kind: fc.constant('toggle'), ref }), weight: 4 },
    fc.record({ kind: fc.constant('markEpisode'), ref }),
    {
      arbitrary: fc.record({
        choice,
        kind: fc.constant('setWhen'),
        refs: fc.array(ref, { maxLength: 3, minLength: 1 }),
      }),
      weight: 3,
    },
    fc.record({
      kind: fc.constant('scope'),
      seasonNumber: fc.option(
        fc.constantFrom(...seasons.map((s) => s.seasonNumber)),
        { nil: undefined },
      ),
    }),
    fc.constant({ kind: 'seen' as const }),
    fc.record({ kind: fc.constant('upTo'), ref }),
    fc.constant({ kind: 'next' as const }),
    fc.constant({ kind: 'finishedItAll' as const }),
    {
      arbitrary: fc.record({
        kind: fc.constant('toastAction'),
        secondary: fc.boolean(),
      }),
      weight: 3,
    },
    { arbitrary: fc.constant({ kind: 'wait' as const }), weight: 2 },
  );
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const seedOf = (seasons: ReadonlyArray<SeasonInfo>): SeriesSeed => ({
  fetchedAt: 1,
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

const scenario = seasonsArb.chain((seasons) =>
  fc.record({
    notYet: fc
      .subarray(airedRegularEpisodes({ seasons } as SeriesBase).map(codeOf))
      .map((codes) => codes.slice(0, 2)),
    presses: fc.array(pressIn(seasons), { maxLength: 14, minLength: 1 }),
    script: fc.oneof(
      { arbitrary: fc.constant<Outcome[]>(['outdated']), weight: 1 },
      {
        arbitrary: fc.array(
          fc.constantFrom<Outcome>(
            'ok',
            'ok',
            'ok',
            'failed',
            'throws',
            'outdated',
            'partial',
          ),
          { maxLength: 12, minLength: 1 },
        ),
        weight: 6,
      },
    ),
    seasons: fc.constant(seasons),
  }),
);

const sorted = (codes: Iterable<string>) => [...codes].sort();

describe('marking commands against the API (marking-8, -10, -11, -25, -46)', () => {
  it('ends every run, and the store holds exactly what the server saved', async () => {
    await fc.assert(
      fc.asyncProperty(
        scenario,
        async ({ notYet, presses, script, seasons }) => {
          const server = fakeServer(seasons, script, notYet);
          const store = createMarkingStore();
          store.getState().seed(seedOf(seasons), 'seed');
          const toasts: ToastInput[] = [];
          const commands = createMarkingCommands({
            actions: server.actions as never,
            isSignedIn: () => true,
            now: () => NOW,
            promptSignIn: () => {},
            store,
            toast: (toast) => toasts.push(toast),
          });
          for (const press of presses) {
            switch (press.kind) {
              case 'toggle':
                void commands.toggleEpisode(SERIES, press.ref);
                break;
              case 'markEpisode':
                void commands.markEpisode(SERIES, press.ref);
                break;
              case 'setWhen':
                commands.setWhen(SERIES, press.refs, press.choice, 'them');
                break;
              case 'scope':
                void commands.toggleScope(SERIES, press.seasonNumber);
                break;
              case 'seen':
                commands.markSeen(SERIES, 'Show');
                break;
              case 'upTo':
                commands.markUpTo(SERIES, press.ref, { kind: 'now' });
                break;
              case 'next':
                void commands.markNext(SERIES);
                break;
              case 'finishedItAll':
                commands.answerFirstTracking(SERIES, 'finished');
                break;
              case 'toastAction': {
                const toast = toasts.at(-1);
                const action = press.secondary
                  ? toast?.secondaryAction
                  : toast?.action;
                // Reload leaves the page; nothing to model
                if (action && action.label !== 'Reload') {
                  action.onClick();
                }
                break;
              }
              case 'wait':
                await flush();
                break;
            }
            // every view the UI draws keeps a skip off a watched episode
            const view = store.getState().series[SERIES]!.view;
            for (const code of view.skipped) {
              expect(view.watched[code]).toBeUndefined();
            }
          }
          for (let round = 0; round < 6; round += 1) {
            await flush();
          }

          const entry = store.getState().series[SERIES]!;
          // every run ended: settled or failed, never left optimistic
          expect(entry.pending).toEqual([]);
          // the store's truth is the server's, a failed write's saved part too
          expect(sorted(Object.keys(entry.base.watched))).toEqual(
            sorted(server.watched.keys()),
          );
          expect(entry.base.skipped).toEqual(sorted(server.skipped));
          for (const [code, record] of server.watched) {
            const held = entry.base.watched[code as EpisodeCode]!;
            expect(held.watchedAt).toBe(record.watchedAt);
            expect(held.dateUnknown).toBe(record.dateUnknown);
          }
          // an outdated tab is offered Reload, never a Try again that fails
          if (script.every((outcome) => outcome === 'outdated')) {
            expect(toasts.map((toast) => toast.action?.label)).not.toContain(
              'Try again',
            );
          }
        },
      ),
    );
  });

  it('never turns a skip into a watch: scope, Seen it, Finished it all and Up to leave skips', async () => {
    await fc.assert(
      fc.asyncProperty(
        seasonsArb.chain((seasons) =>
          fc.record({
            press: pressIn(seasons).filter((press) =>
              ['scope', 'seen', 'upTo', 'finishedItAll'].includes(press.kind),
            ),
            seasons: fc.constant(seasons),
            skip: fc.subarray(
              airedRegularEpisodes({ seasons } as SeriesBase).map(codeOf),
            ),
          }),
        ),
        async ({ press, seasons, skip }) => {
          const server = fakeServer(seasons, ['ok']);
          for (const code of skip) {
            server.skipped.add(code);
          }
          const store = createMarkingStore();
          const seed = seedOf(seasons);
          store.getState().seed(
            {
              ...seed,
              status: {
                ...seed.status!,
                prefs: { ...seed.status!.prefs, skipped: skip },
              },
            },
            'seed',
          );
          const commands = createMarkingCommands({
            actions: server.actions as never,
            isSignedIn: () => true,
            now: () => NOW,
            promptSignIn: () => {},
            store,
            toast: () => {},
          });
          if (press.kind === 'scope') {
            void commands.toggleScope(SERIES, press.seasonNumber);
          } else if (press.kind === 'seen') {
            commands.markSeen(SERIES, 'Show');
          } else if (press.kind === 'upTo') {
            commands.markUpTo(SERIES, press.ref, { kind: 'now' });
          } else {
            commands.answerFirstTracking(SERIES, 'finished');
          }
          // at once (optimistic) and once the server answered
          const check = () => {
            const view = store.getState().series[SERIES]!.view;
            for (const code of skip) {
              expect(view.watched[code as EpisodeCode]).toBeUndefined();
              expect(view.skipped).toContain(code);
            }
          };
          check();
          await flush();
          await flush();
          check();
          for (const code of skip) {
            expect(server.watched.has(code)).toBe(false);
          }
        },
      ),
      { numRuns: 80 },
    );
  });
});

describe('Mark next on a show the store has not seeded (marking-26)', () => {
  const OTHER = 990_003;
  const ids: LibraryIds = {
    favorites: [],
    inProgress: [],
    watched: [],
    watchlist: [OTHER],
  };

  it('places the show as its seeded view says, Finished when that mark was the last', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 8, min: 1 }),
        fc.integer({ max: 8, min: 0 }),
        async (aired, before) => {
          const watchedBefore = Math.min(before, aired - 1);
          const episode = { episodeNumber: watchedBefore + 1, seasonNumber: 1 };
          const seed: SeriesSeed = {
            fetchedAt: NOW,
            seasons: [
              {
                airedEpisodeCount: aired,
                episodeCount: aired,
                seasonNumber: 1,
              },
            ],
            seriesId: OTHER,
            status: {
              isFavorited: false,
              isWatchlisted: true,
              prefs: {
                firstTrackingAnsweredAt: null,
                neverAskBefore: false,
                skipped: [],
              },
            },
            // the show after the write: the ones before and Next up
            watched: Array.from({ length: watchedBefore + 1 }, (_, index) => ({
              episodeNumber: index + 1,
              seasonNumber: 1,
              watchedAt: 1000,
            })),
          };
          const store = createMarkingStore();
          store.getState().setLibrary({ ids, status: 'ready' });
          const commands = createMarkingCommands({
            actions: {
              markNextEpisode: () =>
                Promise.resolve({
                  data: { episode, seed, watched: [] },
                  ok: true,
                }),
            } as never,
            isSignedIn: () => true,
            now: () => NOW,
            promptSignIn: () => {},
            store,
            toast: () => {},
          });
          await commands.markNext(OTHER);
          const view = store.getState().series[OTHER]!.view;
          const library = store.getState().library;
          expect(library).toEqual({
            ids: libraryAfter(ids, OTHER, view),
            status: 'ready',
          });
          const finished = watchedBefore + 1 === aired;
          expect(library).toMatchObject({
            ids: {
              inProgress: finished ? [] : [OTHER],
              watched: finished ? [OTHER] : [],
              watchlist: [],
            },
          });
        },
      ),
      { numRuns: 40 },
    );
  });
});

/** Commands over a store seeded with `seed`, against a fake API */
function harness(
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
    toast: (toast) => toasts.push(toast),
  });
  return { calls, commands, server, store, toasts };
}

/** A show and the viewer's marks on it, as a seed */
const seededShow = seasonsArb.chain((seasons) => {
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

describe('the eye of a season or the show (marking-25)', () => {
  it('unmarks only a done scope it knows aired episodes for, keeps specials, and leaves an all-skipped one alone', async () => {
    await fc.assert(
      fc.asyncProperty(
        seededShow,
        fc.option(fc.integer({ max: 4, min: 0 }), { nil: undefined }),
        async (seed, seasonNumber) => {
          const t = harness(seed);
          const prior = t.store.getState().series[SERIES]!.view;
          const aired =
            seasonNumber === undefined
              ? airedRegularEpisodes(prior)
              : airedInSeason(prior, seasonNumber);
          // the show's Finished rule: any watch in the scope counts (aired or
          // not, specials aside for the whole show), as `started` does
          const watched = Object.keys(prior.watched).filter((code) => {
            const ref = parseCode(code)!;
            return seasonNumber === undefined
              ? ref.seasonNumber > 0
              : ref.seasonNumber === seasonNumber;
          });
          const open = aired.filter(
            (ref) =>
              !prior.watched[codeOf(ref)] &&
              !prior.skipped.includes(codeOf(ref)),
          );
          await t.commands.toggleScope(SERIES, seasonNumber);
          await flush();
          const unmarked = t.calls.includes('unmarkScope');
          // only a scope with aired episodes, one watched and none open
          expect(unmarked).toBe(
            aired.length > 0 && watched.length > 0 && open.length === 0,
          );
          if (
            aired.length === 0 ||
            (watched.length === 0 && open.length === 0)
          ) {
            // nothing known aired, or all skipped: no write at all
            expect(t.calls).toEqual([]);
          }
          if (unmarked && seasonNumber === undefined) {
            const view = t.store.getState().series[SERIES]!.view;
            for (const code of Object.keys(prior.watched)) {
              expect(Boolean(view.watched[code as EpisodeCode])).toBe(
                code.startsWith('S00'),
              );
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe('a show whose viewer read failed (marking-32)', () => {
  it('refuses every command: no write, no optimistic change, and says why', async () => {
    const press = fc.constantFrom(
      'toggleEpisode',
      'markEpisode',
      'markNext',
      'toggleScope',
      'markSeen',
      'markUpTo',
      'skip',
      'finishedItAll',
    );
    await fc.assert(
      fc.asyncProperty(seededShow, press, async (seed, name) => {
        const t = harness({ ...seed, unavailable: true });
        const before = t.store.getState().series[SERIES];
        const ref = { episodeNumber: 1, seasonNumber: 1 };
        const commands = t.commands;
        const run: Record<string, () => unknown> = {
          finishedItAll: () => commands.answerFirstTracking(SERIES, 'finished'),
          markEpisode: () => commands.markEpisode(SERIES, ref),
          markNext: () => commands.markNext(SERIES),
          markSeen: () => commands.markSeen(SERIES, 'Show'),
          markUpTo: () => commands.markUpTo(SERIES, ref, { kind: 'now' }),
          skip: () => commands.setWhen(SERIES, [ref], { kind: 'skip' }, 'E1'),
          toggleEpisode: () => commands.toggleEpisode(SERIES, ref),
          toggleScope: () => commands.toggleScope(SERIES),
        };
        await run[name]!();
        await flush();
        expect(t.calls).toEqual([]);
        expect(t.store.getState().series[SERIES]).toBe(before);
        expect(t.toasts.map((toast) => toast.tone)).toEqual(['error']);
      }),
      { numRuns: 60 },
    );
  });
});

describe('the watchlist and the library ids (marking-27, marking-28)', () => {
  const IDS: LibraryIds = {
    favorites: [11],
    inProgress: [12],
    watched: [13],
    watchlist: [14],
  };

  it('refuses to add a started show to the watchlist', async () => {
    await fc.assert(
      fc.asyncProperty(seededShow, async (seed) => {
        const t = harness(seed, ['ok'], IDS);
        const view = t.store.getState().series[SERIES]!.view;
        t.commands.toggleList(SERIES, 'watchlist');
        await flush();
        const started = Object.keys(view.watched).some(
          (code) => !code.startsWith('S00'),
        );
        expect(t.calls.includes('setInList')).toBe(!started);
      }),
      { numRuns: 60 },
    );
  });

  it('a refused toggle takes back only its own show, never another show’s change', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('favorites' as const, 'watchlist' as const),
        fc.constantFrom(11, 12, 13, 14, 15),
        fc.boolean(),
        async (list, other, on) => {
          // the show has nothing watched, so the watchlist takes it
          const t = harness(
            seedOf([
              { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
            ]),
            ['failed'],
            IDS,
          );
          t.commands.toggleList(SERIES, list);
          // another show changes while the request is out
          t.store
            .getState()
            .updateLibraryIds((ids) => withMembership(ids, list, [other], on));
          await flush();
          const library = t.store.getState().library;
          expect(library).toEqual({
            ids: withMembership(IDS, list, [other], on),
            status: 'ready',
          });
        },
      ),
      { numRuns: 40 },
    );
  });
});

describe('Finished it all (marking-10)', () => {
  it('keeps the saved answer when the mark fails: two writes, two runs', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom<Outcome>('failed', 'throws', 'outdated'),
        async (markEnds) => {
          const seed = seedOf([
            { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 },
          ]);
          // the answer saves (ok), the scope mark ends badly
          const t = harness(seed, ['ok', markEnds]);
          t.commands.answerFirstTracking(SERIES, 'finished');
          await flush();
          await flush();
          const entry = t.store.getState().series[SERIES]!;
          expect(entry.pending).toEqual([]);
          expect(entry.base.prefs?.firstTrackingAnsweredAt).toBe(NOW);
          expect(entry.base.watched).toEqual({});
        },
      ),
      { numRuns: 6 },
    );
  });
});

describe('a scope unmark after a write that failed meanwhile (marking-8)', () => {
  it('takes the scope as the API had it, not as the view drew it at the press', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 5, min: 2 }),
        fc.option(fc.constant(1), { nil: undefined }),
        fc.constantFrom<Outcome>('failed', 'throws', 'outdated'),
        async (aired, seasonNumber, skipEnds) => {
          const seed = seedOf([
            { airedEpisodeCount: aired, episodeCount: aired, seasonNumber: 1 },
          ]);
          const t = harness(
            {
              ...seed,
              watched: Array.from({ length: aired }, (_, index) => ({
                episodeNumber: index + 1,
                seasonNumber: 1,
                watchedAt: 1000,
              })),
            },
            // the skip's unmark ends badly, the scope unmark saves
            [skipEnds, 'ok'],
          );
          // Skipped on a watched episode: unmark, then skip
          t.commands.setWhen(
            SERIES,
            [{ episodeNumber: 1, seasonNumber: 1 }],
            { kind: 'skip' },
            'E1',
          );
          // the view drew E1 skipped, the rest watched: the eye unmarks
          void t.commands.toggleScope(SERIES, seasonNumber);
          await flush();
          await flush();
          expect(t.calls).toEqual(['unmarkEpisodes', 'unmarkScope']);
          expect(t.server.watched.size).toBe(0);
          expect(t.store.getState().series[SERIES]!.base.watched).toEqual({});
        },
      ),
      { numRuns: 12 },
    );
  });
});
