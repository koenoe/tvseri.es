// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';

import {
  applyHtmlHints,
  HINT_KEYS,
  VIEWER_HINT_KEYS,
} from '@/lib/viewer/htmlHints';
import { profileRole } from '@/lib/viewer/profileRole';
import { persistPassesHint } from './passesHint';

/** What the pre-paint script says on the next load */
const next = (user: string) => {
  const root = document.createElement('html');
  applyHtmlHints({
    cardYear: 2026,
    extensionMissing: false,
    keys: HINT_KEYS,
    lanes: () => undefined,
    newAccount: false,
    path: '/settings/connected-apps',
    role: profileRole,
    root,
    storage: window.localStorage,
    user,
    viewerKeys: VIEWER_HINT_KEYS,
    year: 2026,
  });
  return { passes: root.dataset.passes, plex: root.dataset.plex };
};

beforeEach(() => window.localStorage.clear());

describe('persistPassesHint', () => {
  it('leaves the next load its stack’s height, for this viewer', () => {
    persistPassesHint('kit', ['netflix', 'plex']);
    expect(next('kit')).toEqual({ passes: '2', plex: '' });
    expect(next('rae')).toEqual({ passes: '3', plex: undefined });
  });

  it('says none once none is connected: no stack is promised', () => {
    persistPassesHint('kit', ['netflix']);
    persistPassesHint('kit', []);
    expect(next('kit')).toEqual({ passes: '0', plex: undefined });
  });

  it('keeps nothing signed out', () => {
    persistPassesHint(null, ['netflix']);
    expect(window.localStorage.length).toBe(0);
  });
});
