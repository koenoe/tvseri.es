// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';

import {
  applyHtmlHints,
  HINT_KEYS,
  SLOT_HINT_KEY,
  VIEWER_HINT_KEYS,
  WEEK_HINT_KEY,
} from '@/lib/viewer/htmlHints';

import { persistHomeHint } from './persistHomeHint';

afterEach(() => {
  window.localStorage.clear();
});

/** What the pre-paint script makes of the stored hints, for `kit` on Home */
const home = () => {
  const root = document.createElement('html');
  applyHtmlHints({
    cardYear: 2025,
    keys: HINT_KEYS,
    newAccount: false,
    path: '/',
    root,
    storage: window.localStorage,
    user: 'kit',
    viewerKeys: VIEWER_HINT_KEYS,
    year: 2026,
  });
  return {
    slot: root.getAttribute('data-home-slot'),
    sync: root.hasAttribute('data-home-sync'),
    week: root.getAttribute('data-home-week'),
  };
};

describe('persistHomeHint: This week for you', () => {
  it('an empty week: the next first paint holds no space for the row', () => {
    persistHomeHint('kit', { weekCount: 0 });
    expect(home().week).toBe('none');
  });

  it.each([
    [1, '1'],
    [3, '3'],
    [4, '4+'],
    [9, '4+'],
  ])(
    '%i tickets: the next first paint holds that many (4 and more alike)',
    (count, value) => {
      persistHomeHint('kit', { weekCount: 0 });
      persistHomeHint('kit', { weekCount: count });
      expect(home().week).toBe(value);
    },
  );
});

describe('persistHomeHint: Continue watching’s slot', () => {
  it.each(['continue', 'get-started', 'none'] as const)(
    'the next first paint holds what the slot drew: %s',
    (slot) => {
      persistHomeHint('kit', { slot });
      expect(home().slot).toBe(slot);
    },
  );

  it('tracks data-home-sync when syncNote is known and preserves it when omitted', () => {
    persistHomeHint('kit', { slot: 'continue', syncNote: true });
    expect(home()).toEqual({ slot: 'continue', sync: true, week: null });

    persistHomeHint('kit', { slot: 'none' });
    expect(home()).toEqual({ slot: 'none', sync: true, week: null });

    persistHomeHint('kit', { slot: 'continue', syncNote: false });
    expect(home()).toEqual({ slot: 'continue', sync: false, week: null });

    persistHomeHint('kit', { slot: 'continue', syncNote: true });
    persistHomeHint('kit', { slot: 'get-started', syncNote: false });
    expect(home()).toEqual({ slot: 'get-started', sync: false, week: null });
  });
});

describe('persistHomeHint without a viewer', () => {
  it('writes nothing', () => {
    persistHomeHint(null, { weekCount: 0 });
    persistHomeHint(null, { slot: 'none' });
    expect(window.localStorage.getItem(WEEK_HINT_KEY)).toBeNull();
    expect(window.localStorage.getItem(SLOT_HINT_KEY)).toBeNull();
  });
});
