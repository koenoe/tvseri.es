// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PLEX_HINT_KEY, PLEX_HINT_VERSION } from '@/lib/viewer/htmlHints';

import { persistPlexHint } from './plexHint';

const stored = () =>
  JSON.parse(window.localStorage.getItem(PLEX_HINT_KEY) ?? 'null');

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('plex hint', () => {
  it('is versioned and for one account', () => {
    persistPlexHint('kit', 'on');
    expect(stored()).toEqual({
      s: 'on',
      u: 'kit',
      v: PLEX_HINT_VERSION,
    });
  });

  it('gives a broken card the waiting placeholder (same shape)', () => {
    persistPlexHint('kit', 'broken');
    expect(stored().s).toBe('wait');
  });

  it('is stored for a signed-in viewer and not for a signed-out one', () => {
    persistPlexHint(null, 'on');
    expect(window.localStorage.getItem(PLEX_HINT_KEY)).toBeNull();
    persistPlexHint('kit', 'paused');
    expect(
      JSON.parse(window.localStorage.getItem(PLEX_HINT_KEY) ?? '{}'),
    ).toMatchObject({
      s: 'paused',
    });
  });

  it('leaves the card working where storage is blocked (private mode)', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => persistPlexHint('kit', 'on')).not.toThrow();
  });
});
