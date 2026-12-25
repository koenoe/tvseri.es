import type { NotificationSettings } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { notificationRows } from './rows';

const lineOf = (syncs: NotificationSettings['next']['syncs']) => {
  const [row] = notificationRows({
    next: {
      episodes: null,
      finished: null,
      followers: null,
      seasons: null,
      syncs,
    },
    off: [],
  });
  return [row?.line, row?.mark && 'name' in row.mark ? row.mark.name : null];
};

describe('Stopped syncs’ line', () => {
  it('counts what runs, and names the one that stopped', () => {
    expect(lineOf({ running: ['netflix'], stopped: [] })).toEqual([
      'Netflix is running',
      'Netflix',
    ]);
    expect(lineOf({ running: ['netflix', 'prime'], stopped: [] })[0]).toBe(
      'Both are running',
    );
    expect(lineOf({ running: ['netflix'], stopped: ['prime'] })).toEqual([
      'Prime Video has stopped',
      'Prime Video',
    ]);
    expect(lineOf({ running: [], stopped: ['netflix', 'prime'] })[0]).toBe(
      '2 have stopped',
    );
  });
});
