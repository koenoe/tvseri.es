import { describe, expect, it } from 'vitest';

import {
  dealRandom,
  seasonsLabel,
  sendToBack,
  slotAt,
} from '@/lib/profile/startCards';

describe('copy', () => {
  it('counts seasons', () => {
    expect(seasonsLabel(1, true)).toBe('1 season out');
    expect(seasonsLabel(3, false)).toBe('3 seasons');
    expect(seasonsLabel(0, false)).toBe('');
  });
});

describe('sendToBack', () => {
  it('moves the top card to the end', () => {
    expect(sendToBack([1, 2, 3])).toEqual([2, 3, 1]);
    expect(sendToBack([])).toEqual([]);
  });
});

describe('dealRandom', () => {
  it('brings a card other than the top to the front, keeping the rest in order', () => {
    expect(dealRandom([1, 2, 3, 4], () => 0)).toEqual([2, 1, 3, 4]);
    expect(dealRandom([1, 2, 3, 4], () => 0.99)).toEqual([4, 1, 2, 3]);
  });

  it('has nothing to deal with one card', () => {
    expect(dealRandom([1], () => 0.5)).toEqual([1]);
  });
});

describe('slotAt', () => {
  it('shows five cards and hides the rest behind the deck', () => {
    expect([0, 1, 2, 3, 4].map((index) => slotAt(index).opacity)).toEqual([
      1, 1, 1, 1, 1,
    ]);
    expect(slotAt(5).opacity).toBe(0);
    expect(slotAt(7).opacity).toBe(0);
  });
});
