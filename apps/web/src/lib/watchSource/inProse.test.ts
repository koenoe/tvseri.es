import { describe, expect, it } from 'vitest';

import { HISTORY_APPS_IN_PROSE, SYNCED_SERVICES_IN_PROSE } from './inProse';

describe('the apps in a sentence', () => {
  it('lists every synced service in Connected apps’ order', () => {
    expect(SYNCED_SERVICES_IN_PROSE).toBe(
      'Netflix, Prime Video, Disney+, HBO Max, Paramount+, Apple TV+ and BBC iPlayer',
    );
  });

  it('lists every app a history comes from, iPlayer short and Plex last', () => {
    expect(HISTORY_APPS_IN_PROSE).toBe(
      'Netflix, Prime Video, Disney+, HBO Max, Paramount+, Apple TV+, iPlayer or Plex',
    );
  });
});
