import { describe, expect, it, vi } from 'vitest';

import { onceEach } from './onceEach';

describe('onceEach', () => {
  it('reads a key once, every asker sharing the one answer', async () => {
    const read = vi.fn(async (key: string) => `card ${key}`);
    const cards = onceEach(read);
    const [a, b] = await Promise.all([cards.get('1'), cards.get('1')]);
    expect(a).toBe('card 1');
    expect(b).toBe('card 1');
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('forgets a failed read (null), so the next ask tries again', async () => {
    const read = vi
      .fn<(key: string) => Promise<string | null>>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce('card 1');
    const cards = onceEach(read);
    expect(await cards.get('1')).toBeNull();
    expect(await cards.get('1')).toBe('card 1');
  });
});
