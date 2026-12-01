// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import usePaginated from './usePaginated';

/**
 * History invariant history-34: new server data (a new ?from=/?month=, a
 * router.refresh) starts a clean list, whatever the old one went through,
 * and an answer still in flight for the old list never lands in the new one.
 */

fc.configureGlobal({ numRuns: 30, seed: 20261130 });

type Item = Readonly<{ id: number }>;
type Seed = Readonly<{
  initialCursor: string | null;
  initialItems: ReadonlyArray<Item>;
  initialPrevCursor: string | null;
}>;

const getId = (item: Item) => item.id;
const reply = (status: number, body?: unknown) =>
  Promise.resolve(
    new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );

const answerArb = fc.constantFrom('ok', 'empty', 'error', 'unauthorized');
const stepArb = fc.record({
  answer: answerArb,
  direction: fc.constantFrom('after' as const, 'before' as const),
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('history-34: a new list starts clean', () => {
  it('after any run of loads, the new seed is the list: idle both ways, its own cursors, no late answers', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(stepArb, { maxLength: 5 }),
        fc.option(fc.constantFrom('a2', 'b2'), { nil: null }),
        fc.option(fc.constantFrom('2024-05'), { nil: null }),
        fc.option(fc.oneof(answerArb, fc.constant('offline')), { nil: null }),
        async (steps, nextCursor, prevCursor, lateAnswer) => {
          let id = 100;
          let release: () => void = () => {};
          let releaseNew: () => void = () => {};
          // one answer per fetch: a load with no cursor fetches nothing
          let answers: string[] = [];
          const fetch = vi.fn(() => {
            const answer = answers.shift() ?? 'late';
            switch (answer) {
              case 'ok':
                return reply(200, {
                  items: [{ id: ++id }],
                  nextCursor: `c${id}`,
                  prevCursor: `p${id}`,
                });
              case 'empty':
                return reply(200, {
                  items: [],
                  nextCursor: 'c',
                  prevCursor: 'p',
                });
              case 'error':
                return reply(500);
              case 'unauthorized':
                return reply(401);
              case 'held':
                // the new list's own read, answered when the test says
                return new Promise<Response>((resolve) => {
                  releaseNew = () =>
                    resolve(
                      new Response(
                        JSON.stringify({
                          items: [{ id: ++id }],
                          nextCursor: `c${id}`,
                        }),
                      ),
                    );
                });
              default:
                // an answer for the old list that lands after the new one
                return new Promise<Response>((resolve, reject) => {
                  release = () =>
                    lateAnswer === 'offline'
                      ? reject(new TypeError('Failed to fetch'))
                      : resolve(
                          lateAnswer === 'error'
                            ? new Response(null, { status: 500 })
                            : lateAnswer === 'unauthorized'
                              ? new Response(null, { status: 401 })
                              : new Response(
                                  JSON.stringify({
                                    items:
                                      lateAnswer === 'empty'
                                        ? []
                                        : [{ id: 999 }],
                                    nextCursor: 'old',
                                    prevCursor: 'old',
                                  }),
                                ),
                        );
                });
            }
          });
          vi.stubGlobal('fetch', fetch);
          const old: Seed = {
            initialCursor: 'c1',
            initialItems: [{ id: 1 }],
            initialPrevCursor: '2024-01',
          };
          const fresh: Seed = {
            initialCursor: nextCursor,
            initialItems: [{ id: 50 }],
            initialPrevCursor: prevCursor,
          };
          const { rerender, result, unmount } = renderHook(
            (seed: Seed) =>
              usePaginated<Item>({
                beforeParam: 'within',
                endpoint: '/api/u/juno/watched',
                getId,
                ...seed,
              }),
            { initialProps: old },
          );
          for (const step of steps) {
            answers = [step.answer];
            await act(() =>
              step.direction === 'after'
                ? result.current.loadMore()
                : result.current.loadBefore(),
            );
          }
          let late: Promise<void> | null = null;
          answers = [];
          if (lateAnswer && result.current.canLoadMore) {
            const reads = fetch.mock.calls.length;
            late = result.current.loadMore();
            // one read at a time each way: a second call while it is in flight reads nothing
            void result.current.loadMore();
            expect(fetch.mock.calls.length).toBe(reads + 1);
          }

          rerender(fresh);

          expect(result.current.status).toBe('idle');
          expect(result.current.beforeStatus).toBe('idle');
          expect(result.current.items).toBe(fresh.initialItems);
          expect(result.current.canLoadMore).toBe(nextCursor !== null);
          expect(result.current.canLoadBefore).toBe(prevCursor !== null);
          if (late) {
            // the new list reads on at once, the old read still in flight
            // (its sentinel fires on the new list's first render; nothing
            // re-arms it if that read is skipped)
            answers = ['held'];
            const before = fetch.mock.calls.length;
            let own: Promise<void> = Promise.resolve();
            await act(async () => {
              own = result.current.loadMore();
            });
            expect(fetch.mock.calls.length).toBe(
              before + (nextCursor === null ? 0 : 1),
            );
            const reading = nextCursor === null ? 'idle' : 'loading';
            expect(result.current.status).toBe(reading);
            // the old list's answer lands first: the new list's status is its own
            await act(async () => {
              release();
              await late;
            });
            expect(result.current.status).toBe(reading);
            expect(result.current.items).toBe(fresh.initialItems);
            await act(async () => {
              releaseNew();
              await own;
            });
            expect(result.current.items).toEqual(
              nextCursor === null
                ? fresh.initialItems
                : [...fresh.initialItems, { id }],
            );
            expect(result.current.items).not.toContainEqual({ id: 999 });
            expect(result.current.status).toBe('idle');
          }
          unmount();
        },
      ),
    );
  });
});
