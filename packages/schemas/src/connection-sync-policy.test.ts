import { describe, expect, it } from 'vitest';

import {
  canSyncNow,
  isManualSync,
  MANUAL_SYNC_SERVICES,
} from './connection-sync-policy';

describe('canSyncNow', () => {
  it('lets anyone run the first sync, and only admins after it', () => {
    expect(canSyncNow('user', null, 'netflix')).toBe(true);
    expect(canSyncNow(undefined, null, 'netflix')).toBe(true);
    expect(canSyncNow('user', 1, 'netflix')).toBe(false);
    expect(canSyncNow('admin', 1, 'netflix')).toBe(true);
  });

  // No nightly run covers a manual service: Sync now is its only way
  it('lets anyone sync a manual service at any time', () => {
    expect(canSyncNow('user', 1, 'disney')).toBe(true);
    expect(canSyncNow(undefined, 1, 'disney')).toBe(true);
  });
});

describe('manual sync', () => {
  it('is Disney+ alone: the server can’t renew its sign-in', () => {
    expect(MANUAL_SYNC_SERVICES).toEqual(['disney']);
    expect(isManualSync('disney')).toBe(true);
    expect(isManualSync('netflix')).toBe(false);
    expect(isManualSync('hbomax')).toBe(false);
  });
});
