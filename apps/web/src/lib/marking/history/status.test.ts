import { describe, expect, it } from 'vitest';

import { viewerTimeZone } from '@/lib/format/viewerZone';

import { chipStatus, chipTitle } from './status';

// Local times, in the run's own zone, passed as the browser passes its own
const now = new Date(2026, 10, 12, 21, 40).getTime();
const ZONE = viewerTimeZone();

describe('chipStatus', () => {
  it('dates a watched episode', () => {
    expect(
      chipStatus('w', { runtime: 0, watchedAt: now }, undefined, now, ZONE),
    ).toBe('Today, 21:40');
    const before = new Date(2026, 10, 9, 20, 5).getTime();
    expect(
      chipStatus('w', { runtime: 0, watchedAt: before }, undefined, now, ZONE),
    ).toBe('Mon, 20:05');
  });

  it('names the other states', () => {
    expect(chipStatus('nd', undefined, undefined, now, ZONE)).toBe(
      'Don’t remember when',
    );
    expect(chipStatus('sk', undefined, undefined, now, ZONE)).toBe('Skipped');
    expect(chipStatus('na', undefined, '2026-11-13', now, ZONE)).toBe(
      'Airs Fri Nov 13',
    );
    expect(chipStatus('', undefined, undefined, now, ZONE)).toBe('Not watched');
    expect(chipStatus('nx', undefined, undefined, now, ZONE)).toBe(
      'Not watched',
    );
  });
});

describe('chipStatus in the zone passed, whatever the runtime’s', () => {
  it('dates a watch in New York', () => {
    // Thu 12 Nov 2026, 22:00 in New York: the 13th has begun in UTC
    const late = Date.parse('2026-11-13T03:00:00Z');
    const watchedAt = Date.parse('2026-11-13T02:40:00Z');
    expect(
      chipStatus(
        'w',
        { runtime: 0, watchedAt },
        undefined,
        late,
        'America/New_York',
      ),
    ).toBe('Today, 21:40');
  });
});

describe('chipTitle', () => {
  it('reads like the status line', () => {
    expect(chipTitle('S02E05 Pop', 'sk', 'Skipped', false)).toBe(
      'S02E05 Pop · Skipped',
    );
    expect(chipTitle('S02E03 Sundae', 'nd', 'x', true)).toBe(
      'S02E03 Sundae · Watched · don’t remember when · I’m up to here',
    );
  });
});

describe('chipTitle: where a watch came from (HS Final 5)', () => {
  it('names a source from elsewhere after the date', () => {
    expect(
      chipTitle('S02E03 Ghosts', 'w', 'Nov 28, 22:41', false, 'netflix-sync'),
    ).toBe('S02E03 Ghosts · Nov 28, 22:41 · Netflix sync');
  });

  it('says nothing for a mark made here, or an episode not watched', () => {
    expect(
      chipTitle('S02E03 Ghosts', 'w', 'Nov 28, 22:41', false, 'here'),
    ).toBe('S02E03 Ghosts · Nov 28, 22:41');
    expect(chipTitle('S02E05 Pop', 'sk', 'Skipped', false, 'plex')).toBe(
      'S02E05 Pop · Skipped',
    );
  });
});
