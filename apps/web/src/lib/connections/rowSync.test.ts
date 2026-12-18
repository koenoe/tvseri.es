import { describe, expect, it } from 'vitest';

import {
  regionShowsRow,
  rowSyncKeyOf,
  rowSyncLine,
  showsSyncedNote,
} from './rowSync';

describe('rowSyncLine: a linked service Where to watch can’t show in the region', () => {
  const syncing = {
    after: ' · Robin',
    at: 5,
    dot: 'receiving',
    linked: true,
    problem: false,
    text: 'Syncing · last sync ',
  } as const;

  it('says so after its words, keeping the pass’s dot', () => {
    expect(rowSyncLine(syncing, false, 'the Netherlands')).toEqual({
      at: 5,
      dot: 'receiving',
      problem: false,
      tail: ' · Robin · not on Where to watch in the Netherlands',
      text: 'Syncing · last sync ',
    });
  });

  it('leaves a service the region lists as it is', () => {
    expect(rowSyncLine(syncing, true, 'the Netherlands')).toEqual({
      at: 5,
      dot: 'receiving',
      problem: false,
      tail: ' · Robin',
      text: 'Syncing · last sync ',
    });
  });

  it('keeps a problem in its own words: that’s what to act on', () => {
    const problem = {
      after: '',
      at: null,
      dot: 'need',
      linked: true,
      problem: true,
      text: 'Signed out · reconnect',
    } as const;
    expect(rowSyncLine(problem, false, 'the Netherlands')).toEqual({
      at: null,
      dot: 'need',
      problem: true,
      tail: '',
      text: 'Signed out · reconnect',
    });
  });
});

describe('a row’s key, region and note', () => {
  it('links a service that can sync and TMDB’s Plex, never a plan of one or another service', () => {
    expect(rowSyncKeyOf({ id: 8, name: 'Netflix' })).toBe('netflix');
    expect(rowSyncKeyOf({ id: 538, name: 'Plex' })).toBe('plex');
    expect(
      rowSyncKeyOf({ id: 1796, name: 'Netflix Standard with Ads' }),
    ).toBeNull();
    expect(rowSyncKeyOf({ id: 41, name: 'ITVX' })).toBeNull();
  });

  it('finds a service in the region under its plan with ads too; Plex needs no region', () => {
    const shows = regionShowsRow([
      { id: 1796, name: 'Netflix Standard with Ads' },
    ]);
    expect(shows('netflix')).toBe(true);
    expect(shows('bbc')).toBe(false);
    expect(shows('plex')).toBe(true);
  });

  it('shows the note while any of the list’s services can sync, not for Plex alone', () => {
    expect(showsSyncedNote([{ id: 8, name: 'Netflix' }])).toBe(true);
    expect(
      showsSyncedNote([
        { id: 538, name: 'Plex' },
        { id: 41, name: 'ITVX' },
      ]),
    ).toBe(false);
  });
});
