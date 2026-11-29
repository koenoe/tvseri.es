import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { within } from './within';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('within', () => {
  it('answers with the read when it answers in time', async () => {
    await expect(within(Promise.resolve(1), 3000, 0)).resolves.toBe(1);
  });

  it('answers with the fallback once the time is up', async () => {
    const answer = within(new Promise<number>(() => {}), 3000, 0);
    await vi.advanceTimersByTimeAsync(3000);
    await expect(answer).resolves.toBe(0);
  });

  it('answers with the fallback when the read fails', async () => {
    await expect(
      within(Promise.reject(new Error('500')), 3000, 0),
    ).resolves.toBe(0);
  });
});
