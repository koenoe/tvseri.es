// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';

import {
  applyHtmlHints,
  HINT_KEYS,
  SETUP_HINT_KEY,
  VIEWER_HINT_KEYS,
} from '@/lib/viewer/htmlHints';

import { persistSetupHint, readSetupHint } from './setupHint';

const OPEN = {
  count: '2 of 5',
  next: 'watched',
  title: 'Finish setting up',
} as const;

afterEach(() => {
  window.localStorage.clear();
});

/** Whether the pre-paint script holds the row for `kit` on `path` */
const held = (path: string) => {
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
  return root.hasAttribute('data-setup');
};

describe('persistSetupHint', () => {
  it('an open setup: the next first paint holds its row on Home and the profile', () => {
    persistSetupHint('kit', OPEN);
    expect(held('/')).toBe(true);
    expect(held('/u/kit')).toBe(true);
  });

  it('a closed one: nothing is held, and the menu has no item', () => {
    persistSetupHint('kit', OPEN);
    persistSetupHint('kit', null);
    expect(held('/')).toBe(false);
    expect(readSetupHint(window.localStorage, 'kit')).toBeNull();
  });

  it('writes nothing without a viewer', () => {
    persistSetupHint(null, OPEN);
    expect(window.localStorage.getItem(SETUP_HINT_KEY)).toBeNull();
  });
});

describe('readSetupHint (the account menu)', () => {
  it('is the open setup’s words and where Continue goes, for this viewer only', () => {
    persistSetupHint('kit', OPEN);
    expect(readSetupHint(window.localStorage, 'kit')).toEqual(OPEN);
    expect(readSetupHint(window.localStorage, 'rae')).toBeNull();
  });

  it('is nothing without storage or for a hint off its shape', () => {
    expect(readSetupHint(null, 'kit')).toBeNull();
    window.localStorage.setItem(
      SETUP_HINT_KEY,
      JSON.stringify({ c: 2, n: 'nowhere', t: 'x', u: 'kit', v: 1 }),
    );
    expect(readSetupHint(window.localStorage, 'kit')).toBeNull();
  });
});
