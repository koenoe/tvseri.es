// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';

import {
  applyHtmlHints,
  HINT_KEYS,
  VIEWER_HINT_KEYS,
  WEEK_HINT_KEY,
} from '@/lib/viewer/htmlHints';

import { persistWeekHint } from './persistWeekHint';

afterEach(() => {
  window.localStorage.clear();
});

/** What the pre-paint script makes of the stored hint, for `kit` on Home */
const homeWeek = () => {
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
  return root.getAttribute('data-home-week');
};

describe('persistWeekHint', () => {
  it('an empty week: the next first paint holds no space for the row', () => {
    persistWeekHint('kit', true);
    expect(homeWeek()).toBe('none');
  });

  it('a week with tickets: the placeholder is held again', () => {
    persistWeekHint('kit', true);
    persistWeekHint('kit', false);
    expect(homeWeek()).toBeNull();
  });

  it('writes nothing without a viewer', () => {
    persistWeekHint(null, true);
    expect(window.localStorage.getItem(WEEK_HINT_KEY)).toBeNull();
  });
});
