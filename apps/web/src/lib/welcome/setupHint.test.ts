// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';
import {
  applyHtmlHints,
  HINT_KEYS,
  VIEWER_HINT_KEYS,
} from '@/lib/viewer/htmlHints';
import { profileRole } from '@/lib/viewer/profileRole';
import { SETUP_HINT_KEY } from '@/lib/viewer/setupHintKey';

import { persistSetupHint } from './setupHint';

const OPEN = {
  count: '2 of 5',
  next: 'watched',
  title: 'Finish setting up',
} as const;

afterEach(() => {
  window.localStorage.clear();
});

/** Whether the pre-paint script holds the card for `kit` on `path` */
const held = (path: string) => {
  const root = document.createElement('html');
  applyHtmlHints({
    cardYear: 2025,
    extensionMissing: false,
    keys: HINT_KEYS,
    lanes: () => undefined,
    newAccount: false,
    path,
    role: profileRole,
    root,
    storage: window.localStorage,
    user: 'kit',
    viewerKeys: VIEWER_HINT_KEYS,
    year: 2026,
  });
  return root.hasAttribute('data-setup');
};

describe('persistSetupHint', () => {
  it('an open setup: the next first paint holds its card on Home and the profile', () => {
    persistSetupHint('kit', OPEN);
    expect(held('/')).toBe(true);
    expect(held('/u/kit')).toBe(true);
  });

  it('a closed one: nothing is held', () => {
    persistSetupHint('kit', OPEN);
    persistSetupHint('kit', null);
    expect(held('/')).toBe(false);
  });

  it('writes nothing without a viewer', () => {
    persistSetupHint(null, OPEN);
    expect(window.localStorage.getItem(SETUP_HINT_KEY)).toBeNull();
  });
});
