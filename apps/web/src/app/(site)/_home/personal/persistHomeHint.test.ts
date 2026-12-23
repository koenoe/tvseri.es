// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';
import {
  applyHtmlHints,
  HINT_KEYS,
  SLOT_HINT_KEY,
  VIEWER_HINT_KEYS,
  WEEK_HINT_KEY,
} from '@/lib/viewer/htmlHints';
import { profileRole } from '@/lib/viewer/profileRole';

import { persistHomeHint } from './persistHomeHint';

afterEach(() => {
  window.localStorage.clear();
});

/** What the pre-paint script makes of the stored hints, for `kit` on Home */
const home = () => {
  const root = document.createElement('html');
  applyHtmlHints({
    cardYear: 2025,
    extensionMissing: false,
    keys: HINT_KEYS,
    lanes: () => undefined,
    newAccount: false,
    path: '/',
    role: profileRole,
    root,
    storage: window.localStorage,
    user: 'kit',
    viewerKeys: VIEWER_HINT_KEYS,
    year: 2026,
  });
  return {
    lane: root.getAttribute('data-home-lane'),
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
  it.each(['continue', 'none'] as const)(
    'the next first paint holds what the slot drew: %s',
    (slot) => {
      persistHomeHint('kit', { slot });
      expect(home().slot).toBe(slot);
    },
  );

  it('tracks data-home-sync when syncNote is known and preserves it when omitted', () => {
    persistHomeHint('kit', { slot: 'continue', syncNote: true });
    expect(home()).toEqual({
      lane: null,
      slot: 'continue',
      sync: true,
      week: null,
    });

    persistHomeHint('kit', { slot: 'none' });
    expect(home()).toEqual({
      lane: null,
      slot: 'none',
      sync: true,
      week: null,
    });

    persistHomeHint('kit', { slot: 'continue', syncNote: false });
    expect(home()).toEqual({
      lane: null,
      slot: 'continue',
      sync: false,
      week: null,
    });

    persistHomeHint('kit', { slot: 'continue', syncNote: true });
    persistHomeHint('kit', { slot: 'none', syncNote: false });
    expect(home()).toEqual({
      lane: null,
      slot: 'none',
      sync: false,
      week: null,
    });
  });
});

describe('persistHomeHint: a first sync’s strip', () => {
  /** Whether the pre-paint script holds the strip's place */
  const strip = () => {
    const root = document.createElement('html');
    applyHtmlHints({
      cardYear: 2025,
      extensionMissing: false,
      keys: HINT_KEYS,
      lanes: () => undefined,
      newAccount: false,
      path: '/',
      role: profileRole,
      root,
      storage: window.localStorage,
      user: 'kit',
      viewerKeys: VIEWER_HINT_KEYS,
      year: 2026,
    });
    return root.hasAttribute('data-home-strip');
  };

  it('holds the strip’s place after a visit that drew it, with or without the row', () => {
    persistHomeHint('kit', { slot: 'continue', syncStrip: true });
    expect(strip()).toBe(true);
    persistHomeHint('kit', { slot: 'none', syncStrip: true });
    expect(strip()).toBe(true);
    expect(home().slot).toBe('none');
  });

  it('drops it once a visit drew none, and keeps it when the links weren’t read', () => {
    persistHomeHint('kit', { slot: 'continue', syncStrip: true });
    persistHomeHint('kit', { slot: 'continue' });
    expect(strip()).toBe(true);
    persistHomeHint('kit', { slot: 'continue', syncStrip: false });
    expect(strip()).toBe(false);
  });

  it('keeps the sync note beside it', () => {
    persistHomeHint('kit', { slot: 'continue', syncNote: true });
    persistHomeHint('kit', { slot: 'continue', syncStrip: true });
    expect(home().sync).toBe(true);
    expect(strip()).toBe(true);
  });
});

describe('persistHomeHint: the In progress lane’s rows', () => {
  it.each([
    [1, '1'],
    [2, '2'],
    [3, null],
    [0, null],
  ])('%i rows: the next first paint draws %s', (laneRows, value) => {
    persistHomeHint('kit', { laneRows, slot: 'continue' });
    expect(home().lane).toBe(value);
  });

  it('forgets the rows when the slot draws no lane', () => {
    persistHomeHint('kit', { laneRows: 1, slot: 'continue' });
    persistHomeHint('kit', { slot: 'none' });
    expect(home().lane).toBeNull();
  });

  it('keeps the sync note while it writes the rows', () => {
    persistHomeHint('kit', { slot: 'continue', syncNote: true });
    persistHomeHint('kit', { laneRows: 2, slot: 'continue' });
    expect(home()).toMatchObject({ lane: '2', sync: true });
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
