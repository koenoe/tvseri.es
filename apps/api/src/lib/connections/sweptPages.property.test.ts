import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { newestFirst } from './plays';
import type { HistoryEntry, PageCursor } from './reader';
import { sweptPages } from './sweptPages';

/**
 * Past bug 454d9b171: HBO Max, Disney+ and Apple TV+ build their history
 * whole in each sync step, and a page started at a position, so a play gone
 * or added between steps shifted the rest: one was handed out twice or never.
 */

fc.configureGlobal({ seed: 20261205 });

type Play = Readonly<{ key: string; watchedAt: number }>;

/** A history's plays: few dates, so ties (ordered by key) are common */
const playsArb = (prefix: string) =>
  fc
    .uniqueArray(
      fc.record({
        key: fc.integer({ max: 40, min: 0 }).map((n) => `${prefix}${n}`),
        watchedAt: fc.integer({ max: 6, min: 1 }),
      }),
      { maxLength: 14, selector: ({ key }) => key },
    )
    .map((plays) => [...plays].sort(newestFirst));

/** What changes before a step: plays gone (by index) and plays added */
const changeArb = fc.record({
  added: playsArb('new'),
  gone: fc.array(fc.nat(), { maxLength: 3 }),
});

const entryOf = ({ key, watchedAt }: Play): HistoryEntry => ({
  key,
  row: null,
  watchedAt,
});

describe('sweptPages (property)', () => {
  it('import-44: across steps that each build the list again, a play that stayed is handed out once, none twice, newest first, whatever was added or removed meanwhile', async () => {
    await fc.assert(
      fc.asyncProperty(
        playsArb('p'),
        fc.array(changeArb, { maxLength: 8 }),
        fc.integer({ max: 4, min: 1 }),
        fc.integer({ max: 2, min: 1 }),
        async (initial, changes, pageSize, pagesPerStep) => {
          let list: ReadonlyArray<Play> = initial;
          let stayed = new Set(initial.map(({ key }) => key));
          const handed: Play[] = [];
          let page = 0;
          let from: PageCursor | null | undefined;

          for (let step = 0; step <= changes.length + 40; step += 1) {
            const change = changes[step - 1];
            if (change) {
              const gone = new Set(
                change.gone.map(
                  (at) => list[at % Math.max(list.length, 1)]?.key,
                ),
              );
              const kept = list.filter(({ key }) => !gone.has(key));
              // A play's key is its own: one added now is new to the list
              list = [
                ...kept,
                ...change.added.map((play) => ({
                  ...play,
                  key: `${play.key}@${step}`,
                })),
              ].sort(newestFirst);
              stayed = new Set([...stayed].filter((key) => !gone.has(key)));
            }
            // A new step: the history is swept again, the cursor carried on
            const swept = list;
            const readPage = sweptPages<Play>({
              entriesOf: async (items) => ({
                entries: items.map(entryOf),
                ok: true,
              }),
              pageSize,
              sweep: async () => ({ invalid: 0, items: swept, ok: true }),
            });
            for (let n = 0; n < pagesPerStep; n += 1) {
              const read = await readPage(page, {
                from,
                hasTime: () => true,
              });
              if (!read.ok || 'walking' in read) {
                throw new Error('a sweep that always answers never walks');
              }
              handed.push(...read.page.entries);
              if (!read.next) {
                const keys = handed.map(({ key }) => key);
                expect(new Set(keys).size).toBe(keys.length);
                for (const key of stayed) {
                  expect(keys).toContain(key);
                }
                for (let at = 1; at < handed.length; at += 1) {
                  expect(
                    newestFirst(handed[at - 1] as Play, handed[at] as Play),
                  ).toBeLessThan(0);
                }
                return;
              }
              from = read.next;
              page = read.next.page;
            }
          }
          throw new Error('the pages never ended');
        },
      ),
      { numRuns: 300 },
    );
  });
});
