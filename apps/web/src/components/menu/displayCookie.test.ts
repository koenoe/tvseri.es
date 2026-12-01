// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { PROMPT_HINT_KEY, VIEWER_HINT_KEYS } from '@/lib/viewer/htmlHints';

import { forgetViewer } from './displayCookie';

afterEach(() => {
  window.localStorage.clear();
});

describe('forgetViewer', () => {
  it('drops every hint of the viewer, Your circle’s included, and keeps the visitor’s prompt answers', () => {
    for (const key of [...VIEWER_HINT_KEYS, PROMPT_HINT_KEY]) {
      window.localStorage.setItem(key, '{}');
    }
    expect(VIEWER_HINT_KEYS).toContain('tvseries:circle-hint');
    forgetViewer();
    for (const key of VIEWER_HINT_KEYS) {
      expect(window.localStorage.getItem(key)).toBeNull();
    }
    expect(window.localStorage.getItem(PROMPT_HINT_KEY)).toBe('{}');
  });
});
