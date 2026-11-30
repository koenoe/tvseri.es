import type { BulkLibraryInput } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: () => false,
}));

import { createBulk } from './bulk';
import { createMarkingStore } from './store';
import type { ToastInput } from './toasts';

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

const NOW = 5_000;

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const scenario = fc.record({
  // the list as the server has it: show → added date
  listed: fc.uniqueArray(fc.integer({ max: 10, min: 1 }), { maxLength: 5 }),
  // the server fails some shows, or the whole request
  outcome: fc.oneof(
    fc.constant('refused' as const),
    fc.uniqueArray(fc.integer({ max: 10, min: 1 }), { maxLength: 3 }),
  ),
  picked: fc.uniqueArray(fc.integer({ max: 10, min: 1 }), {
    maxLength: 6,
    minLength: 1,
  }),
  undo: fc.boolean(),
});

describe('a bulk add (marking-38)', () => {
  it('writes only the shows not on the list, so rollback and Undo put the list back exactly', async () => {
    await fc.assert(
      fc.asyncProperty(scenario, async ({ listed, outcome, picked, undo }) => {
        const server = new Map(listed.map((id) => [id, id * 100]));
        const before = new Map(server);
        const store = createMarkingStore();
        const sorted = () => [...server.keys()].sort((a, b) => a - b);
        store.getState().setLibrary({
          ids: {
            favorites: [],
            inProgress: [],
            watched: [],
            watchlist: sorted(),
          },
          status: 'ready',
        });
        const toasts: ToastInput[] = [];
        let first = true;
        const bulk = createBulk({
          bulkLibrary: (input: BulkLibraryInput) => {
            const failing = first && outcome !== 'refused' ? outcome : [];
            if (first && outcome === 'refused') {
              first = false;
              return Promise.resolve({
                error: 'failed' as const,
                ok: false as const,
              });
            }
            first = false;
            const done: number[] = [];
            const failed: number[] = [];
            for (const item of input.items) {
              if (failing.includes(item.id)) {
                failed.push(item.id);
              } else if (input.op === 'watchlist-add') {
                server.set(item.id, item.addedAt ?? NOW);
                done.push(item.id);
              } else {
                server.delete(item.id);
                done.push(item.id);
              }
            }
            return Promise.resolve({
              data: { done, failed },
              ok: true as const,
            });
          },
          isSignedIn: () => true,
          promptSignIn: () => {},
          store,
          toast: (toast) => toasts.push(toast),
        });

        await bulk(
          'watchlist-add',
          picked.map((id) => ({ id })),
        );
        const ids = () => {
          const library = store.getState().library;
          return library.status === 'ready' ? library.ids.watchlist : null;
        };
        // what failed is rolled back: the store is the server's list
        expect(ids()).toEqual(sorted());
        // a show already on the list keeps its added date
        for (const [id, addedAt] of before) {
          expect(server.get(id)).toBe(addedAt);
        }
        const action = toasts.at(-1)?.action;
        if (undo && action?.label === 'Undo') {
          action.onClick();
          await flush();
          expect(server).toEqual(before);
          expect(ids()).toEqual([...before.keys()].sort((a, b) => a - b));
        }
      }),
    );
  });
});
