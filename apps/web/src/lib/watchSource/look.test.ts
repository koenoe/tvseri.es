import { describe, expect, it } from 'vitest';

import {
  isElsewhere,
  sourceHref,
  sourceLabel,
  sourceLogo,
  sourceName,
} from './look';

describe('sourceLabel: what a tag and a Came from row say (HS Final 7.10)', () => {
  it('names a sync by its service, then Plex, an import and here', () => {
    expect(sourceLabel('netflix-sync')).toBe('Netflix sync');
    expect(sourceLabel('prime-sync')).toBe('Prime Video sync');
    expect(sourceLabel('bbc-sync')).toBe('BBC iPlayer sync');
    expect(sourceLabel('hbomax-sync')).toBe('HBO Max sync');
    expect(sourceLabel('disney-sync')).toBe('Disney+ sync');
    expect(sourceLabel('paramount-sync')).toBe('Paramount+ sync');
    expect(sourceLabel('appletv-sync')).toBe('Apple TV+ sync');
    expect(sourceLabel('plex')).toBe('Plex');
    expect(sourceLabel('csv')).toBe('Imported CSV');
    expect(sourceLabel('here')).toBe('Marked here');
  });
});

describe('sourceName: the service in a sentence ("Netflix won’t match…")', () => {
  it('is the service for a sync, else the label', () => {
    expect(sourceName('netflix-sync')).toBe('Netflix');
    expect(sourceName('plex')).toBe('Plex');
  });
});

describe('sourceLogo: the 16px logo', () => {
  it('is the service’s TMDB logo for a sync and Plex, none for CSV and here (a glyph)', () => {
    expect(sourceLogo('netflix-sync')).toBe(
      'https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg',
    );
    expect(sourceLogo('disney-sync')).toBe(
      'https://image.tmdb.org/t/p/w92/97yvRBw1GzX7fXprcF80er19ot.jpg',
    );
    expect(sourceLogo('hbomax-sync')).toBe(
      'https://image.tmdb.org/t/p/w92/jbe4gVSfRlbPTdESXhEKpornsfu.jpg',
    );
    expect(sourceLogo('paramount-sync')).toBe(
      'https://image.tmdb.org/t/p/w92/h5DcR0J2EESLitnhR8xLG1QymTE.jpg',
    );
    expect(sourceLogo('appletv-sync')).toBe(
      'https://image.tmdb.org/t/p/w92/mcbz1LgtErU9p4UdbZ0rG6RTWHX.jpg',
    );
    expect(sourceLogo('plex')).toBe(
      'https://image.tmdb.org/t/p/w92/vLZKlXUNDcZR7ilvfY9Wr9k80FZ.jpg',
    );
    expect(sourceLogo('csv')).toBeNull();
    expect(sourceLogo('here')).toBeNull();
  });
});

describe('isElsewhere: only a watch from elsewhere is tagged', () => {
  it('is false for a mark made here and an unknown source', () => {
    expect(isElsewhere('netflix-sync')).toBe(true);
    expect(isElsewhere('csv')).toBe(true);
    expect(isElsewhere('here')).toBe(false);
    expect(isElsewhere(null)).toBe(false);
    expect(isElsewhere(undefined)).toBe(false);
  });
});

describe('sourceHref: where the owner’s tag goes (HS Final 6)', () => {
  it('a sync opens its card in Connected apps, Plex the Plex card', () => {
    expect(sourceHref('netflix-sync', false)).toBe(
      '/settings/connected-apps?app=netflix',
    );
    expect(sourceHref('bbc-sync', false)).toBe(
      '/settings/connected-apps?app=bbc',
    );
    expect(sourceHref('disney-sync', false)).toBe(
      '/settings/connected-apps?app=disney',
    );
    expect(sourceHref('hbomax-sync', false)).toBe(
      '/settings/connected-apps?app=hbomax',
    );
    expect(sourceHref('paramount-sync', false)).toBe(
      '/settings/connected-apps?app=paramount',
    );
    expect(sourceHref('appletv-sync', false)).toBe(
      '/settings/connected-apps?app=appletv',
    );
    expect(sourceHref('plex', false)).toBe('/settings/connected-apps?app=plex');
  });

  it('CSV goes to the last import only while it can be undone; else no link', () => {
    expect(sourceHref('csv', true)).toBe('/settings/import#last-import');
    expect(sourceHref('csv', false)).toBeNull();
  });

  it('here is never a link', () => {
    expect(sourceHref('here', true)).toBeNull();
  });
});
