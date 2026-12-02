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
    week: root.getAttribute('data-home-week'),
  };
};

describe('persistHomeHint: This week for you', () => {
  it('an empty week: the next first paint holds no space for the row', () => {
    persistHomeHint('kit', { weekEmpty: true });
    expect(home().week).toBe('none');
  });

  it('a week with tickets: the placeholder is held again', () => {
    persistHomeHint('kit', { weekEmpty: true });
    persistHomeHint('kit', { weekEmpty: false });
    expect(home().week).toBeNull();
  });
});

describe('persistHomeHint: Continue watching’s slot', () => {
  it.each(['continue', 'get-started', 'none'] as const)(
    'the next first paint holds what the slot drew: %s',
    (slot) => {
      persistHomeHint('kit', { slot });
      expect(home().slot).toBe(slot);
    },
  );
});

describe('persistHomeHint without a viewer', () => {
  it('writes nothing', () => {
    persistHomeHint(null, { weekEmpty: true });
    persistHomeHint(null, { slot: 'none' });
    expect(window.localStorage.getItem(WEEK_HINT_KEY)).toBeNull();
    expect(window.localStorage.getItem(SLOT_HINT_KEY)).toBeNull();
  });
});
