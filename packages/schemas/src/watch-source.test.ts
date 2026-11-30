import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { RestoreWhenSchema } from './marking';
import {
  serviceOfSource,
  WATCH_SOURCES,
  WatchSourceSchema,
  watchSourceOf,
} from './watch-source';

const UUID = '0b9c1f9e-2f4b-4c3a-9a51-3f6f5d0c7e21';

describe('WatchSourceSchema', () => {
  it('takes every sync, Plex, a CSV import and a mark made here', () => {
    for (const source of [
      'netflix-sync',
      'prime-sync',
      'disney-sync',
      'hbomax-sync',
      'paramount-sync',
      'appletv-sync',
      'bbc-sync',
      'plex',
      'csv',
      'here',
    ]) {
      expect(v.is(WatchSourceSchema, source), source).toBe(true);
    }
  });

  it('refuses a service id, a sync tag and anything else', () => {
    for (const source of ['netflix', `netflix-sync:${UUID}`, 'Plex', '']) {
      expect(v.is(WatchSourceSchema, source), source).toBe(false);
    }
  });

  it('lists them in the Came from order: services, then Plex, CSV, here', () => {
    expect(WATCH_SOURCES).toEqual([
      'netflix-sync',
      'prime-sync',
      'disney-sync',
      'hbomax-sync',
      'paramount-sync',
      'appletv-sync',
      'bbc-sync',
      'plex',
      'csv',
      'here',
    ]);
  });
});

describe('serviceOfSource', () => {
  it('names the connected service a sync source came from', () => {
    expect(serviceOfSource('prime-sync')).toBe('prime');
    expect(serviceOfSource('bbc-sync')).toBe('bbc');
    expect(serviceOfSource('hbomax-sync')).toBe('hbomax');
    expect(serviceOfSource('disney-sync')).toBe('disney');
    expect(serviceOfSource('paramount-sync')).toBe('paramount');
  });

  it('is null for a source that is no sync', () => {
    expect(serviceOfSource('plex')).toBeNull();
    expect(serviceOfSource('csv')).toBeNull();
    expect(serviceOfSource('here')).toBeNull();
  });
});

// HS Final, section 1 "What we can know": the source a record shows
describe('watchSourceOf', () => {
  it('takes a stored source over anything the record suggests', () => {
    expect(
      watchSourceOf({
        importId: `netflix-sync:${UUID}`,
        source: 'here',
        watchProviderName: 'Plex',
      }),
    ).toBe('here');
  });

  it('reads an old synced record from its sync tag', () => {
    expect(watchSourceOf({ importId: `netflix-sync:${UUID}` })).toBe(
      'netflix-sync',
    );
    expect(watchSourceOf({ importId: `prime-sync:${UUID}` })).toBe(
      'prime-sync',
    );
    expect(
      watchSourceOf({
        importId: `bbc-sync:${UUID}`,
        watchProviderName: 'BBC iPlayer',
      }),
    ).toBe('bbc-sync');
  });

  it('reads an old imported record from its import id', () => {
    expect(watchSourceOf({ importId: UUID })).toBe('csv');
    // An import naming Plex as the service is still the import's
    expect(watchSourceOf({ importId: UUID, watchProviderName: 'Plex' })).toBe(
      'csv',
    );
  });

  it('reads an old Plex scrobble from its provider when nothing imported it', () => {
    expect(watchSourceOf({ watchProviderName: 'Plex' })).toBe('plex');
    expect(watchSourceOf({ importId: null, watchProviderName: 'Plex' })).toBe(
      'plex',
    );
  });

  it('knows nothing of an old hand mark, never calling it here', () => {
    expect(watchSourceOf({})).toBeUndefined();
    // A hand mark with Netflix as your service says Netflix too
    expect(watchSourceOf({ watchProviderName: 'Netflix' })).toBeUndefined();
    expect(watchSourceOf({ watchProviderName: null })).toBeUndefined();
  });

  it('reads nothing from an import id it does not recognise', () => {
    expect(watchSourceOf({ importId: 'netflix-sync:42' })).toBeUndefined();
    expect(
      watchSourceOf({ importId: 'something', watchProviderName: 'Plex' }),
    ).toBeUndefined();
  });

  it('ignores a stored value that is no source', () => {
    expect(watchSourceOf({ importId: UUID, source: 'netflix' })).toBe('csv');
  });
});

describe('RestoreWhenSchema: Undo puts a record back with its tag', () => {
  it('takes an import id or a sync’s tag, and the record’s source', () => {
    const restore = {
      importId: 'netflix-sync:0b9c1f9e-2f4b-4c3a-9a51-3f6f5d0c7e21',
      kind: 'restore',
      source: 'netflix-sync',
      watchedAt: Date.UTC(2024, 0, 1),
    };
    expect(v.is(RestoreWhenSchema, restore)).toBe(true);
    expect(
      v.is(RestoreWhenSchema, {
        ...restore,
        importId: '0b9c1f9e-2f4b-4c3a-9a51-3f6f5d0c7e21',
        source: 'csv',
      }),
    ).toBe(true);
    expect(v.is(RestoreWhenSchema, { ...restore, importId: 'made-up' })).toBe(
      false,
    );
    expect(v.is(RestoreWhenSchema, { ...restore, source: 'disney' })).toBe(
      false,
    );
  });
});
