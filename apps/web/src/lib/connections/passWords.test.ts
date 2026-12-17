import { describe, expect, it } from 'vitest';

import {
  broughtInTitle,
  firstSyncSince,
  sinceText,
  syncLead,
} from './passWords';

describe('broughtInTitle', () => {
  it('counts the series, or none on a run from before they were counted', () => {
    expect(broughtInTitle(3)).toBe('Brought in · 3');
    expect(broughtInTitle(null)).toBe('Brought in');
  });
});

describe('firstSyncSince', () => {
  it('leaves a day for the client to word', () => {
    expect(
      firstSyncSince({ since: 5 }, { everything: undefined, total: 9 }),
    ).toEqual({
      at: 5,
      line: 'From {day} to today.',
      title: 'How far back',
    });
  });

  it('words Everything as How far back did, the service’s own line first', () => {
    expect(
      firstSyncSince({ since: null }, { everything: undefined, total: 2542 }),
    ).toEqual({
      at: null,
      line: 'All 2,542 episodes in its history, in one go.',
      title: 'How far back',
    });
    expect(
      firstSyncSince({ since: null }, { everything: 'All of it.', total: 9 }),
    ).toEqual({
      at: null,
      line: 'All of it.',
      title: 'How far back',
    });
  });

  it('is null for a run that isn’t a first sync', () => {
    expect(
      firstSyncSince({}, { everything: undefined, total: null }),
    ).toBeNull();
  });
});

describe('syncLead', () => {
  it('drops "no sync yet" beside a last sync whose run is gone', () => {
    expect(syncLead('No sync has run yet.', null, 5)).toBeNull();
    expect(syncLead('No sync has run yet.', null, null)).toBe(
      'No sync has run yet.',
    );
    expect(syncLead('Lead', {}, 5)).toBe('Lead');
  });
});

describe('sinceText', () => {
  it('writes the day into the line', () => {
    expect(
      sinceText({
        at: new Date(2026, 7, 15).getTime(),
        line: 'From {day} to today.',
      }),
    ).toBe('From August 15, 2026 to today.');
  });

  it('keeps Everything’s line as sent', () => {
    expect(
      sinceText({ at: null, line: 'Your whole history, in one go.' }),
    ).toBe('Your whole history, in one go.');
  });
});
