// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';

import {
  applyHtmlHints,
  HINT_KEYS,
  VIEWER_HINT_KEYS,
} from '@/lib/viewer/htmlHints';

import { persistShelvesHint } from './shelvesHint';

afterEach(() => {
  window.localStorage.clear();
});

/** What the pre-paint script makes of the stored hint, for `kit` on `path` */
const shelves = (path = '/u/kit/library/watchlist') => {
  const root = document.createElement('html');
  applyHtmlHints({
    keys: HINT_KEYS,
    newAccount: false,
    path,
    root,
    storage: window.localStorage,
    user: 'kit',
    viewerKeys: VIEWER_HINT_KEYS,
    year: 2026,
  });
  return root.getAttribute('data-shelves');
};

describe('persistShelvesHint', () => {
  it('your next first paint draws the shelves your nav draws now', () => {
    persistShelvesHint('kit', { snoozed: 1, stopped: 2 });
    expect(shelves()).toBe('stopped snoozed');
    persistShelvesHint('kit', { snoozed: 1, stopped: 0 });
    expect(shelves()).toBe('snoozed');
  });

  it('none at all is known too: the ghost then leaves both out', () => {
    persistShelvesHint('kit', { snoozed: 0, stopped: 0 });
    expect(shelves()).toBe('');
    // an API before Snoozed counts it as none
    persistShelvesHint('kit', { stopped: 3 });
    expect(shelves()).toBe('stopped');
  });

  it('is per viewer, and only on a Library (it styles only your own ghost)', () => {
    persistShelvesHint('kit', { snoozed: 1, stopped: 1 });
    expect(shelves('/u/kit/library')).toBe('stopped snoozed');
    expect(shelves('/u/kit')).toBeNull();
    persistShelvesHint('nina', { snoozed: 1, stopped: 1 });
    expect(shelves()).toBeNull();
  });

  it('writes nothing signed out', () => {
    persistShelvesHint(null, { snoozed: 1 });
    expect(window.localStorage.length).toBe(0);
  });
});
