import { describe, expect, it } from 'vitest';

import { bingeLine, ladderNote, ladderTitle } from './bingeCopy';

describe('bingeCopy', () => {
  it('words the hero’s line from the pace and the plan', () => {
    expect(
      bingeLine({
        mode: 'weekends',
        perNight: 2,
        plan: { nights: 47 },
        runtime: 50,
      }),
    ).toEqual(['1h 40m a night', 'weekends', '47 nights']);
  });

  it('heads the ladder with the size and how it counts', () => {
    expect(ladderTitle([10, 8, 8])).toBe('3 seasons, 26 episodes');
    expect([ladderNote(false), ladderNote(true)]).toEqual([
      'When each one is done',
      'seasons in fives',
    ]);
  });
});
