import { titleKey } from '@tvseri.es/import';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { db } from '../../../../test/db';
import { deleteConnection } from './index';
import {
  forgetNotThisShow,
  keepMatchedTitles,
  matchedTitles,
  notThisShowOf,
  rememberNotThisShow,
} from './notThisShow';

fc.configureGlobal({ numRuns: 80, seed: 20261130 });

const USER = 'user-1';
const NOW = Date.parse('2026-11-19T12:00:00Z');

const titleArb = fc.oneof(
  fc.constantFrom(
    'Task',
    'TASK',
    'Dark (TV)',
    'Dark',
    'The Office (U.K.)',
    '#1 Show',
    'ロマンス',
  ),
  fc.string({ maxLength: 12, minLength: 1 }),
);

describe('Not this show (property)', () => {
  it('skips exactly the remembered title and show, for that service, until forgotten', async () => {
    await fc.assert(
      fc.asyncProperty(
        titleArb,
        fc.integer({ max: 3, min: 1 }),
        titleArb,
        fc.integer({ max: 3, min: 1 }),
        async (title, seriesId, asked, askedSeries) => {
          fc.pre(titleKey(title) !== '');
          db.reset();
          const [item] = await rememberNotThisShow(
            USER,
            'netflix',
            seriesId,
            [title],
            NOW,
          );
          const same =
            titleKey(asked) === titleKey(title) && askedSeries === seriesId;
          expect(
            (await notThisShowOf(USER, 'netflix'))(asked, askedSeries),
          ).toBe(same);
          expect((await notThisShowOf(USER, 'prime'))(asked, askedSeries)).toBe(
            false,
          );
          // Outlives a Disconnect
          await deleteConnection(USER, 'netflix');
          expect((await notThisShowOf(USER, 'netflix'))(title, seriesId)).toBe(
            true,
          );
          await forgetNotThisShow(USER, 'netflix', seriesId, item?.title ?? '');
          expect((await notThisShowOf(USER, 'netflix'))(title, seriesId)).toBe(
            false,
          );
        },
      ),
    );
  });

  it('keeps every title a sync matched to a show, once each, however often it is read', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.array(
            fc.record({
              seriesId: fc.integer({ max: 3, min: 1 }),
              serviceTitle: titleArb,
            }),
            { maxLength: 4 },
          ),
          { maxLength: 4 },
        ),
        async (pages) => {
          db.reset();
          for (const page of pages) {
            await keepMatchedTitles(USER, 'netflix', page);
          }
          for (const seriesId of [1, 2, 3]) {
            const expected = new Set(
              pages
                .flat()
                .filter((match) => match.seriesId === seriesId)
                .map(({ serviceTitle }) => serviceTitle),
            );
            expect(
              new Set(await matchedTitles(USER, 'netflix', seriesId)),
            ).toEqual(expected);
          }
        },
      ),
    );
  });
});
