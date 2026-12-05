import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import fc from 'fast-check';

import { flush, harness, SERIES, seededShow } from '../testing/markingServer';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

describe('a show whose viewer read failed (marking-32)', () => {
  it('refuses every command: no write, no optimistic change, and says why', async () => {
    const press = fc.constantFrom(
      'toggleEpisode',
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
