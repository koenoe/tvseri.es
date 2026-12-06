import type { LibraryIds } from '@tvseri.es/schemas';
import { rotationIndex } from '@tvseri.es/utils';
import { describe, expect, it } from 'vitest';

import { viewerStart } from './viewerPaths';

const EMPTY: LibraryIds = {
  favorites: [],
  inProgress: [],
  watched: [],
  watchlist: [],
};

const DAY = '2026-11-17';

describe('viewerStart', () => {
  it('starts from a finished show, a different one each day', () => {
    const watched = [11, 12, 13, 14];
    const ids = { ...EMPTY, favorites: [21], watched };

    expect(viewerStart(ids, DAY)).toBe(
      watched[rotationIndex(DAY, watched.length, 'connected-start')],
    );
    expect(viewerStart(ids, '2026-11-18')).not.toBe(viewerStart(ids, DAY));
  });

  it('falls back to a favourite, then a show in progress, then none', () => {
    expect(
      viewerStart({ ...EMPTY, favorites: [21], inProgress: [31] }, DAY),
    ).toBe(21);
    expect(viewerStart({ ...EMPTY, inProgress: [31] }, DAY)).toBe(31);
    expect(viewerStart(EMPTY, DAY)).toBeUndefined();
  });
});
