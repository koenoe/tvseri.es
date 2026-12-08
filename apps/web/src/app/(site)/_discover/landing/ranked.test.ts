import { describe, expect, it } from 'vitest';

import { rankedPage, showMoreLabel } from './ranked';

describe('ranked list paging', () => {
  const fifty = Array.from({ length: 50 }, (_, index) => `show ${index + 1}`);

  it('pages 10 at a time with ranks and a range', () => {
    const first = rankedPage(fifty, 0, 10);
    expect(first.range).toBe('1–10 of 50');
    expect(first.atStart).toBe(true);
    expect(first.atEnd).toBe(false);
    expect(first.items[0]).toEqual({ item: 'show 1', rank: 1 });
    const last = rankedPage(fifty, 4, 10);
    expect(last.range).toBe('41–50 of 50');
    expect(last.atEnd).toBe(true);
    expect(last.items.at(-1)).toEqual({ item: 'show 50', rank: 50 });
  });

  it('clamps the page and handles a short list', () => {
    expect(rankedPage(fifty, 9, 10).range).toBe('41–50 of 50');
    expect(rankedPage(fifty, -1, 10).range).toBe('1–10 of 50');
    const short = rankedPage(fifty.slice(0, 23), 2, 10);
    expect(short.range).toBe('21–23 of 23');
    expect(short.atEnd).toBe(true);
    expect(rankedPage([], 0, 10).range).toBe('0 of 0');
  });

  it("labels the phone's next step and ends at the last show", () => {
    expect(showMoreLabel(5, 50, 5)).toBe('Show 6 to 10 of 50');
    expect(showMoreLabel(45, 50, 5)).toBe('Show 46 to 50 of 50');
    expect(showMoreLabel(20, 23, 5)).toBe('Show 21 to 23 of 23');
    expect(showMoreLabel(50, 50, 5)).toBeNull();
  });
});
