import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import type { EpisodeCode } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { viewerTimeZone } from '@/lib/format/viewerZone';
import { airedRegularEpisodes, codeOf } from '../progress';
import { createMarkingStore } from '../store';
import { NOW, seasons as seasonsArb } from '../testing/arbitraries';
import {
  fakeServer,
  flush,
  type Outcome,
  type Ref,
  SERIES,
  seedOf,
} from '../testing/markingServer';
import type { ToastInput } from '../toasts';
import type { SeasonInfo, SeriesBase } from '../types';
import type { WhenChoice } from '../when';
import { createMarkingCommands } from './index';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

/** One thing the viewer does on the show page */
type Press =
  | Readonly<{ kind: 'toggle'; ref: Ref }>
  | Readonly<{
      kind: 'setWhen';
      refs: ReadonlyArray<Ref>;
      choice: WhenChoice | { kind: 'skip' } | { kind: 'unmark' };
    }>
  | Readonly<{ kind: 'scope'; seasonNumber?: number }>
  | Readonly<{ kind: 'seen' }>
  | Readonly<{ kind: 'upTo'; ref: Ref }>
  | Readonly<{ kind: 'stopAt'; ref: Ref }>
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
    fc.record({ kind: fc.constant('stopAt'), ref }),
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
            timeZone: viewerTimeZone,
            toast: (toast) => toasts.push(toast),
          });
          for (const press of presses) {
            switch (press.kind) {
              case 'toggle':
                void commands.toggleEpisode(SERIES, press.ref);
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
              case 'stopAt':
                commands.stopAt(SERIES, press.ref, 'Show');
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
            timeZone: viewerTimeZone,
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
