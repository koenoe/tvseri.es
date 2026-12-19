import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { db } from '../../../../test/db';
import { deleteConnection, getConnection, saveConnection } from './index';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

const USER = 'user-1';
const NOW = Date.parse('2026-11-19T12:00:00Z');

type Step =
  | Readonly<{ op: 'link'; profile: 'A' | 'B' }>
  | Readonly<{ op: 'disconnect' }>
  | Readonly<{ op: 'synced'; at: number; matcher: number }>;

const stepArb: fc.Arbitrary<Step> = fc.oneof(
  fc.record({
    op: fc.constant('link' as const),
    profile: fc.constantFrom('A' as const, 'B' as const),
  }),
  fc.constant({ op: 'disconnect' as const }),
  fc.record({
    at: fc.integer({ max: 100, min: 1 }),
    matcher: fc.integer({ max: 3, min: 1 }),
    op: fc.constant('synced' as const),
  }),
);

const link = (profile: string) =>
  saveConnection({
    createdAt: NOW,
    lastSyncedAt: null,
    latestEpisodeTitle: null,
    latestTitle: null,
    latestWatchedAt: null,
    profileId: profile,
    profileName: null,
    secret: 'sealed',
    service: 'netflix',
    status: 'ok',
    total: null,
    userAgent: null,
    userId: USER,
    via: 'extension',
  });

/**
 * What linking again keeps: where the sync got to for the same profile (live
 * or left by Disconnect), the last sync and the first one's day only on a live one, the re-check's
 * matcher always
 */
type Model = Readonly<{
  firstSince?: number;
  live: boolean;
  profile: string | null;
  recheckedWith?: number;
  syncedThrough: number | null;
  lastSyncedAt: number | null;
}>;

describe('linking again (property)', () => {
  it('keeps the sync position for the same profile only, the last sync only while connected, the re-check always', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(stepArb, { maxLength: 10 }), async (steps) => {
        db.reset();
        let model: Model = {
          lastSyncedAt: null,
          live: false,
          profile: null,
          syncedThrough: null,
        };
        for (const step of steps) {
          if (step.op === 'link') {
            await link(step.profile);
            const same = model.profile === step.profile;
            model = {
              firstSince: model.live && same ? model.firstSince : undefined,
              lastSyncedAt: model.live && same ? model.lastSyncedAt : null,
              live: true,
              profile: step.profile,
              recheckedWith: model.recheckedWith,
              syncedThrough: same ? model.syncedThrough : null,
            };
          } else if (step.op === 'disconnect') {
            await deleteConnection(USER, 'netflix');
            model = { ...model, live: false };
          } else if (model.live) {
            const [item] = db
              .dump('Connections')
              .filter((row) => row.sk === 'SERVICE#netflix');
            db.seed('Connections', [
              {
                ...item,
                firstSince: NOW - 2 * step.at,
                lastSyncedAt: NOW + step.at,
                recheckedWith: step.matcher,
                syncedThrough: NOW - step.at,
              },
            ]);
            model = {
              ...model,
              firstSince: NOW - 2 * step.at,
              lastSyncedAt: NOW + step.at,
              recheckedWith: step.matcher,
              syncedThrough: NOW - step.at,
            };
          }
          const connection = await getConnection(USER, 'netflix', true);
          const keys = db.dump('Connections').map((row) => row.sk);
          if (!model.live) {
            // Only the session goes; where the sync got to stays
            expect(connection).toBeNull();
            if (model.profile !== null) {
              expect(keys).toContain('RESUME#netflix');
            }
            continue;
          }
          expect(keys).not.toContain('RESUME#netflix');
          expect(connection?.profileId).toBe(model.profile);
          expect(connection?.syncedThrough ?? null).toBe(model.syncedThrough);
          expect(connection?.lastSyncedAt).toBe(model.lastSyncedAt);
          expect(connection?.firstSince).toBe(model.firstSince);
          expect(connection?.recheckedWith).toBe(model.recheckedWith);
        }
      }),
    );
  });
});
