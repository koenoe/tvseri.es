import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import {
  CONNECTION_PROVIDERS,
  connectionServiceOf,
  isPlexProvider,
  pickedServiceOf,
  sameService,
} from './connectionService';

describe('connectionServiceOf: which connectable service a TMDB provider is', () => {
  it('knows each service by TMDB id', () => {
    expect(connectionServiceOf({ id: 8, name: 'Netflix' })).toBe('netflix');
    expect(connectionServiceOf({ id: 9, name: 'Amazon Prime Video' })).toBe(
      'prime',
    );
    expect(connectionServiceOf({ id: 337, name: 'Disney Plus' })).toBe(
      'disney',
    );
    expect(connectionServiceOf({ id: 1899, name: 'HBO Max' })).toBe('hbomax');
    expect(connectionServiceOf({ id: 531, name: 'Paramount Plus' })).toBe(
      'paramount',
    );
    expect(connectionServiceOf({ id: 350, name: 'Apple TV' })).toBe('appletv');
    expect(connectionServiceOf({ id: 38, name: 'BBC iPlayer' })).toBe('bbc');
  });

  it('knows one under another region’s id by its name, whatever the case', () => {
    expect(connectionServiceOf({ id: 119, name: 'amazon prime video' })).toBe(
      'prime',
    );
  });

  it('knows Netflix’s plan with ads as Netflix: the same account syncs', () => {
    expect(
      connectionServiceOf({ id: 1796, name: 'Netflix Standard with Ads' }),
    ).toBe('netflix');
    expect(
      connectionServiceOf({ id: 9999, name: 'Netflix basic with Ads' }),
    ).toBe('netflix');
  });

  it('knows each by its app’s own name too', () => {
    expect(connectionServiceOf({ id: 582, name: 'Paramount+' })).toBe(
      'paramount',
    );
    expect(connectionServiceOf({ id: 1, name: 'Disney+' })).toBe('disney');
    expect(connectionServiceOf({ id: 1, name: 'Apple TV+' })).toBe('appletv');
    expect(connectionServiceOf({ id: 1, name: 'Prime Video' })).toBe('prime');
  });

  it('is null for a service that can’t sync', () => {
    expect(connectionServiceOf({ id: 103, name: 'Channel 4' })).toBeNull();
  });

  it('names every connectable service', () => {
    expect(Object.keys(CONNECTION_PROVIDERS).sort()).toEqual(
      [...CONNECTION_SERVICES].sort(),
    );
  });
});

describe('isPlexProvider: Plex’s free catalogue, apart from the media server', () => {
  it('knows TMDB’s Plex by id or by name', () => {
    expect(isPlexProvider({ id: 538, name: 'Plex' })).toBe(true);
    expect(isPlexProvider({ id: 1, name: 'plex' })).toBe(true);
    expect(isPlexProvider({ id: 2077, name: 'Plex Channel' })).toBe(true);
  });

  it('is no other service, and no connectable service is Plex', () => {
    expect(isPlexProvider({ id: 8, name: 'Netflix' })).toBe(false);
    expect(isPlexProvider({ id: 9, name: 'Plexamp' })).toBe(false);
    // never pinned: the scrobble webhook doesn’t mean its catalogue is used
    expect(connectionServiceOf({ id: 538, name: 'Plex' })).toBeNull();
  });
});

describe('sameService', () => {
  it('matches by id or by name', () => {
    expect(sameService({ id: 8, name: 'x' }, { id: 8, name: 'y' })).toBe(true);
    expect(
      sameService({ id: 1, name: 'Netflix' }, { id: 2, name: 'NETFLIX' }),
    ).toBe(true);
    expect(sameService({ id: 1, name: 'a' }, { id: 2, name: 'b' })).toBe(false);
  });
});

describe('pickedServiceOf: the same pick in any region, never another plan', () => {
  it('is the connectable service under any region’s id', () => {
    expect(pickedServiceOf({ id: 119, name: 'Prime Video' })).toBe('prime');
    expect(pickedServiceOf({ id: 8, name: 'Netflix' })).toBe('netflix');
  });

  it('is nothing for Netflix with Ads, under any id or old name', () => {
    expect(
      pickedServiceOf({ id: 1796, name: 'Netflix Standard with Ads' }),
    ).toBeNull();
    expect(
      pickedServiceOf({ id: 9999, name: 'Netflix basic with Ads' }),
    ).toBeNull();
  });

  it('is nothing for a channel or tier inside another service', () => {
    expect(
      pickedServiceOf({ id: 2303, name: 'Paramount+ Amazon Channel' }),
    ).toBeNull();
  });
});
