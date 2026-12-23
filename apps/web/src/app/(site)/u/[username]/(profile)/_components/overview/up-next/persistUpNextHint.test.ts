// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';

import {
  applyHtmlHints,
  HINT_KEYS,
  VIEWER_HINT_KEYS,
} from '@/lib/viewer/htmlHints';
import { profileRole } from '@/lib/viewer/profileRole';

import { persistUpNextHint } from './persistUpNextHint';

afterEach(() => {
  window.localStorage.clear();
});

/** What the pre-paint script makes of the stored hint, for `viewer` on `path` */
const upNext = (path: string, viewer = 'kit') => {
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
    user: viewer,
    viewerKeys: VIEWER_HINT_KEYS,
    year: 2026,
  });
  return root.getAttribute('data-up-next');
};

describe('persistUpNextHint', () => {
  it('a profile whose Watching now was the empty line holds that line’s space on the next first paint', () => {
    persistUpNextHint('kit', 'nina', true);
    expect(upNext('/u/nina')).toBe('empty');
    expect(upNext('/u/Nina')).toBe('empty');
    expect(upNext('/u/juno')).toBeNull();
  });

  it('only on the overview, where the block is', () => {
    persistUpNextHint('kit', 'nina', true);
    expect(upNext('/u/nina/library/watching')).toBeNull();
  });

  it('forgets the profile once it draws a card again', () => {
    persistUpNextHint('kit', 'nina', true);
    persistUpNextHint('kit', 'nina', false);
    expect(upNext('/u/nina')).toBeNull();
  });

  it('is this viewer’s alone', () => {
    persistUpNextHint('kit', 'nina', true);
    expect(upNext('/u/nina', 'rae')).toBeNull();
  });

  it('keeps the last 20 profiles', () => {
    for (let n = 1; n <= 21; n += 1) {
      persistUpNextHint('kit', `member-${n}`, true);
    }
    expect(upNext('/u/member-1')).toBeNull();
    expect(upNext('/u/member-2')).toBe('empty');
    expect(upNext('/u/member-21')).toBe('empty');
  });

  it('writes nothing signed out', () => {
    persistUpNextHint(null, 'nina', true);
    expect(window.localStorage.length).toBe(0);
  });
});
