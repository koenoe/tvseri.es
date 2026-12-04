import { describe, expect, it, vi } from 'vitest';

import { MAX_PAUSED, snoozePaused } from './setPaused';

const ok = { data: undefined, ok: true } as const;
const failed = { error: 'failed', ok: false } as const;

describe('snoozePaused', () => {
  it('sends one Snooze per show, in order', async () => {
    const update = vi.fn().mockResolvedValue(ok);
    const result = await snoozePaused([1, 2, 3], update);
    expect(update.mock.calls).toEqual([
      [1, { paused: 'snooze' }],
      [2, { paused: 'snooze' }],
      [3, { paused: 'snooze' }],
    ]);
    expect(result).toEqual({ done: [1, 2, 3], ok: true });
  });

  it('reports the shows the API refused so they can come back', async () => {
    const update = vi
      .fn()
      .mockResolvedValueOnce(ok)
      .mockResolvedValueOnce(failed)
      .mockRejectedValueOnce(new Error('network'));
    const result = await snoozePaused([1, 2, 3], update);
    expect(result).toEqual({ done: [1], ok: false });
  });

  it('sends exactly the cap', async () => {
    const update = vi.fn().mockResolvedValue(ok);
    const all = Array.from({ length: MAX_PAUSED }, (_, i) => i + 1);
    expect(await snoozePaused(all, update)).toEqual({
      done: all,
      ok: true,
    });
    expect(update).toHaveBeenCalledTimes(MAX_PAUSED);
  });

  it('sends nothing for too many or invalid ids', async () => {
    const update = vi.fn();
    const many = Array.from({ length: MAX_PAUSED + 1 }, (_, i) => i + 1);
    expect(await snoozePaused(many, update)).toEqual({
      done: [],
      ok: false,
    });
    expect(await snoozePaused([0, -1], update)).toEqual({
      done: [],
      ok: false,
    });
    expect(update).not.toHaveBeenCalled();
  });
});
