import { describe, expect, it } from 'vitest';

import { isStore, streamingServices } from './streamingServices';

// The UK services TMDB lists, plus the usual stores
const UK = [
  { id: 8, name: 'Netflix' },
  { id: 9, name: 'Amazon Prime Video' },
  { id: 350, name: 'Apple TV' },
  { id: 337, name: 'Disney Plus' },
  { id: 9999, name: 'JustWatch TV Free' },
  { id: 2, name: 'Apple TV Store' },
  { id: 35, name: 'Rakuten TV' },
  { id: 38, name: 'BBC iPlayer' },
  { id: 130, name: 'Sky Store' },
  { id: 10, name: 'Amazon Video' },
  { id: 3, name: 'Google Play Movies' },
  { id: 29, name: 'Sky Go' },
  { id: 41, name: 'ITVX' },
  { id: 4242, name: 'Some Store' },
];

describe('streamingServices', () => {
  it('keeps subscription and free services, in order', () => {
    expect(streamingServices(UK).map((provider) => provider.name)).toEqual([
      'Netflix',
      'Amazon Prime Video',
      'Apple TV',
      'Disney Plus',
      'BBC iPlayer',
      'Sky Go',
      'ITVX',
    ]);
  });
});

describe('isStore', () => {
  it('knows Apple TV the service (350) from the Apple TV Store (2)', () => {
    expect(isStore({ id: 350, name: 'Apple TV' })).toBe(false);
    expect(isStore({ id: 2, name: 'Apple TV Store' })).toBe(true);
    // TMDB named its store "Apple TV" before Apple's rename
    expect(isStore({ id: 2, name: 'Apple TV' })).toBe(true);
  });
  it('reads Apple TV without an id (an answer cached before it) as the service', () => {
    expect(isStore({ name: 'Apple TV' })).toBe(false);
  });
  it('knows the stores by id, and by name without one', () => {
    expect(isStore({ id: 10, name: 'Amazon Video' })).toBe(true);
    expect(isStore({ name: 'Amazon Video' })).toBe(true);
    expect(isStore({ id: 35, name: 'Rakuten TV' })).toBe(true);
    expect(isStore({ name: 'Google Play Movies' })).toBe(true);
    expect(isStore({ name: 'Microsoft Store' })).toBe(true);
  });
  it('does not mistake a subscription for one', () => {
    expect(isStore({ name: 'Apple TV+' })).toBe(false);
    expect(isStore({ name: 'Apple TV Plus' })).toBe(false);
    expect(isStore({ id: 9, name: 'Prime Video' })).toBe(false);
    expect(isStore({ name: 'Netflix' })).toBe(false);
    expect(isStore({ name: 'JustWatch TV Free' })).toBe(false);
  });
});
