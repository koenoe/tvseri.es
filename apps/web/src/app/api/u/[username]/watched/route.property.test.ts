import { WATCH_SOURCES } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

import { jumpRange } from '@/lib/profile/diary';
import { monthKeyArb, zoneArb } from '@/lib/profile/diary.arbitraries';

import { GET } from './route';

/**
 * The History diary's later pages over any query (History invariants
 * history-2, -30 and -33): a cursor goes on under the range and source of
 * the page it came from, in the owner's zone, and a malformed value is a
 * 400.
 */

fc.configureGlobal({ numRuns: 150, seed: 20261130 });

const getViewer = vi.fn();
const resolveProfileUser = vi.fn();
const loadHistoryPage = vi.fn();
const loadNewerMonth = vi.fn();
const loadHistoryTimeZone = vi.fn();
const auth = vi.fn();

vi.mock('@/auth/viewer', () => ({
  getViewer: (...args: unknown[]) => getViewer(...args),
}));
vi.mock('@/lib/profile/user', () => ({
  resolveProfileUser: (...args: unknown[]) => resolveProfileUser(...args),
}));
vi.mock('@/auth', () => ({
  default: (...args: unknown[]) => auth(...args),
}));
vi.mock('@/lib/profile/pages', () => ({
  loadHistoryPage: (...args: unknown[]) => loadHistoryPage(...args),
}));
vi.mock('@/lib/profile/history', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/profile/history')>()),
  loadHistoryTimeZone: (...args: unknown[]) => loadHistoryTimeZone(...args),
  loadNewerMonth: (...args: unknown[]) => loadNewerMonth(...args),
}));

const IMPORT = '7f9c2c1e-5b8a-4d3e-9f10-2a6b8c4d5e6f';

const setUp = (zone: string, owner: boolean) => {
  getViewer
    .mockReset()
    .mockResolvedValue({ accessToken: 'token', id: 'v1', role: 'user' });
  resolveProfileUser.mockReset().mockResolvedValue({
    isOwner: owner,
    user: { id: 'u1', username: 'juno' },
  });
  auth.mockReset().mockResolvedValue({
    user: {
      lastImport: {
        createdAt: new Date().toISOString(),
        importId: IMPORT,
        status: 'done',
      },
    },
  });
  loadHistoryPage
    .mockReset()
    .mockResolvedValue({ items: [], nextCursor: null });
  loadNewerMonth
    .mockReset()
    .mockResolvedValue({ items: [], nextCursor: null, prevCursor: null });
  loadHistoryTimeZone.mockReset().mockResolvedValue(zone);
};

const get = (query: URLSearchParams) =>
  GET(new NextRequest(`http://localhost/api/u/juno/watched?${query}`), {
    params: Promise.resolve({ username: 'juno' }),
  });

const optional = <T>(arb: fc.Arbitrary<T>) =>
  fc.option(arb, { nil: undefined });

describe('history-33: a cursor goes on under its own range and source', () => {
  it('reads the jump’s range in the owner’s zone with the same source and cursor; `within` wins over `month`', async () => {
    await fc.assert(
      fc.asyncProperty(
        optional(monthKeyArb),
        optional(monthKeyArb),
        optional(fc.constantFrom(...WATCH_SOURCES)),
        optional(fc.base64String({ maxLength: 40, minLength: 4 })),
        zoneArb,
        fc.boolean(),
        async (month, within, from, cursor, zone, owner) => {
          setUp(zone, owner);
          const query = new URLSearchParams();
          for (const [name, value] of Object.entries({
            cursor,
            from,
            month,
            within,
          })) {
            if (value !== undefined) {
              query.set(name, value);
            }
          }
          const response = await get(query);
          expect(response.status).toBe(200);
          const gate = expect.objectContaining({
            accessToken: 'token',
            userId: 'u1',
          });
          if (within) {
            expect(loadNewerMonth).toHaveBeenCalledWith(gate, within, from);
            expect(loadHistoryPage).not.toHaveBeenCalled();
            return;
          }
          expect(loadHistoryPage).toHaveBeenCalledTimes(1);
          const [read] = loadHistoryPage.mock.calls[0] as [
            Readonly<Record<string, unknown>>,
          ];
          expect(read).toEqual({
            accessToken: 'token',
            cursor: cursor ?? null,
            limit: 100,
            // history-10: the owner's open import on every later page, null for anyone else
            openImport: owner ? IMPORT : null,
            userId: 'u1',
            ...(month ? jumpRange(month, zone) : {}),
            ...(from ? { from } : {}),
          });
        },
      ),
    );
  });
});

describe('history-30: a malformed month, within or source is a 400', () => {
  const malformedArb = fc.oneof(
    fc.constantFrom('2024-13', '1999-12', '2024-3', 'march', '', 'netflix'),
    fc.string({ maxLength: 8 }),
  );

  it('refuses before reading anything', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('month', 'within', 'from'),
        malformedArb,
        async (name, value) => {
          const valid =
            name === 'from'
              ? (WATCH_SOURCES as ReadonlyArray<string>).includes(value)
              : /^(\d{4})-(0[1-9]|1[0-2])$/.test(value) &&
                Number(value.slice(0, 4)) >= 2000;
          fc.pre(!valid);
          setUp('UTC', false);
          const response = await get(new URLSearchParams({ [name]: value }));
          expect(response.status).toBe(400);
          expect(loadHistoryPage).not.toHaveBeenCalled();
          expect(loadNewerMonth).not.toHaveBeenCalled();
        },
      ),
    );
  });
});
