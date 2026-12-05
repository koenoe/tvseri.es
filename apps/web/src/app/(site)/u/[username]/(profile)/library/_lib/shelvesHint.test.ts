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
    cardYear: 2025,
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
    persistShelvesHint('kit', { stopped: 2 });
    expect(shelves()).toBe('stopped');
  });

  it('none at all is known too: the ghost then leaves Stopped out', () => {
    persistShelvesHint('kit', { stopped: 0 });
    expect(shelves()).toBe('');
  });

  it('is per viewer, and only on a Library (it styles only your own ghost)', () => {
    persistShelvesHint('kit', { stopped: 1 });
    expect(shelves('/u/kit/library')).toBe('stopped');
    expect(shelves('/u/kit')).toBeNull();
    persistShelvesHint('nina', { stopped: 1 });
    expect(shelves()).toBeNull();
  });

  it('says which filter chips your Watching drew, whatever the nav drew', () => {
    persistShelvesHint('kit', { stopped: 2 });
    persistShelvesHint('kit', { watchingFilters: ['waiting', 'snoozed'] });
    expect(shelves()).toBe('stopped watching-waiting watching-snoozed');
    // the nav's next write keeps the chips'
    persistShelvesHint('kit', { stopped: 0 });
    expect(shelves()).toBe('watching-waiting watching-snoozed');
    persistShelvesHint('kit', { watchingFilters: ['snoozed'] });
    expect(shelves()).toBe('watching-snoozed');
    persistShelvesHint('kit', { watchingFilters: [] });
    expect(shelves()).toBe('');
  });

  it('writes nothing signed out', () => {
    persistShelvesHint(null, { stopped: 1 });
    expect(window.localStorage.length).toBe(0);
  });
});
