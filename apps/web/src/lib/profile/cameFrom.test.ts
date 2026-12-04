import type { WatchSourceCounts } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { cameFrom, parseFrom } from './cameFrom';

const counts = (
  sources: Partial<WatchSourceCounts['sources']>,
  unknown = 0,
): WatchSourceCounts => ({
  sources: {
    'appletv-sync': 0,
    'bbc-sync': 0,
    csv: 0,
    'disney-sync': 0,
    'hbomax-sync': 0,
    here: 0,
    'netflix-sync': 0,
    'paramount-sync': 0,
    plex: 0,
    'prime-sync': 0,
    ...sources,
  },
  unknown,
});

describe('cameFrom: the Came from list (HS Final 3)', () => {
  it('lists the sources with a count in a fixed order, Everything first with every episode', () => {
    const list = cameFrom(
      counts(
        {
          'bbc-sync': 188,
          csv: 930,
          here: 116,
          'netflix-sync': 2904,
          plex: 402,
          'prime-sync': 611,
        },
        200,
      ),
    );
    expect(list?.everything).toBe(5351);
    expect(list?.rows.map((row) => row.source)).toEqual([
      'netflix-sync',
      'prime-sync',
      'bbc-sync',
      'plex',
      'csv',
      'here',
    ]);
    expect(list?.unknown).toBe(200);
    expect(list?.everythingName).toBe('Everything, 5,351 episodes');
  });

  it('leaves out a source with none', () => {
    const list = cameFrom(counts({ here: 3, plex: 4 }));
    expect(list?.rows).toEqual([
      { count: 4, label: 'Plex', name: 'Plex, 4 episodes', source: 'plex' },
      {
        count: 3,
        label: 'Marked here',
        name: 'Marked here, 3 episodes',
        source: 'here',
      },
    ]);
  });

  it('leaves out a source whose count drifted below zero', () => {
    const list = cameFrom(counts({ csv: -2, here: 3, plex: 4 }));
    expect(list?.rows.map((row) => row.source)).toEqual(['plex', 'here']);
    expect(list?.everything).toBe(7);
    expect(cameFrom(counts({ csv: -2, here: 3 }))).toBeNull();
  });

  it('is hidden with fewer than two sources: a hand-only owner never sees it', () => {
    expect(cameFrom(counts({ here: 40 }, 300))).toBeNull();
    expect(cameFrom(counts({}, 12))).toBeNull();
  });
});

describe('caption: why the rows don’t add up', () => {
  const caption = (unknown: number) =>
    cameFrom(counts({ here: 3, 'netflix-sync': 1 }, unknown))?.caption;

  it('says it once, plainly; nothing when every mark is named', () => {
    expect(caption(200)).toBe('200 older marks have no source to show.');
    expect(caption(1)).toBe('1 older mark has no source to show.');
    expect(caption(1200)).toBe('1,200 older marks have no source to show.');
    expect(caption(0)).toBeNull();
  });

  it('names a row with one episode in the singular', () => {
    expect(
      cameFrom(counts({ here: 1, 'netflix-sync': 1 }))?.rows[0]?.name,
    ).toBe('Netflix sync, 1 episode');
  });
});

describe('parseFrom: `?from=`', () => {
  it('takes a source, else nothing (a malformed one shows everything)', () => {
    expect(parseFrom('netflix-sync')).toBe('netflix-sync');
    expect(parseFrom(['plex', 'csv'])).toBe('plex');
    expect(parseFrom('netflix')).toBeNull();
    expect(parseFrom(undefined)).toBeNull();
  });
});
