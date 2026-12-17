import { describe, expect, it } from 'vitest';

import { appSyncNoteOf } from './homeSyncNote';

const AT = Date.UTC(2026, 11, 8, 5, 12);

describe('appSyncNoteOf: the sync note as the app reads it', () => {
  it('leads last night’s episodes from one service to History filtered by it', () => {
    expect(
      appSyncNoteOf({
        href: '/u/koen/history?from=bbc-sync',
        kind: 'synced',
        serviceNames: 'BBC iPlayer',
        tone: 'calm',
        writtenTotal: 1,
      }),
    ).toEqual({
      connectedApp: null,
      history: { from: 'bbc-sync' },
      href: '/u/koen/history?from=bbc-sync',
      parts: [
        { at: null, kind: 'text', text: 'Last night' },
        { at: null, kind: 'sep', text: ' · ' },
        { at: null, kind: 'strong', text: '1 episode' },
        { at: null, kind: 'text', text: ' from BBC iPlayer' },
      ],
      tone: 'calm',
    });
  });

  it('leads several services’ episodes, and a quiet sync, to all of History', () => {
    expect(
      appSyncNoteOf({
        href: '/u/koen/history',
        kind: 'synced',
        serviceNames: 'Netflix and Prime Video',
        tone: 'calm',
        writtenTotal: 8,
      }).history,
    ).toEqual({ from: null });
    const quiet = appSyncNoteOf({
      href: '/u/koen/history',
      kind: 'nothing-new',
      syncedAt: AT,
      tone: 'calm',
    });
    expect(quiet.history).toEqual({ from: null });
    expect(quiet.parts[1]).toEqual({ at: AT, kind: 'clock', text: '' });
  });

  it('leads a review or a service that needs the viewer to its Connected apps card', () => {
    const problem = appSyncNoteOf({
      href: '/settings/connected-apps?app=netflix',
      kind: 'problem',
      problem: 'signed-out',
      serviceName: 'Netflix',
      tone: 'need',
    });
    expect(problem.history).toBeNull();
    expect(problem.connectedApp).toEqual({ service: 'netflix' });
    // the card it opens offers Connect again, never a browser to switch in
    expect(
      appSyncNoteOf({
        href: '/settings/connected-apps?app=netflix',
        kind: 'problem',
        problem: 'profile-changed',
        serviceName: 'Netflix',
        tone: 'need',
      }).parts.at(-1),
    ).toEqual({ at: null, kind: 'text', text: 'reconnect' });
    expect(problem.tone).toBe('need');
    const review = appSyncNoteOf({
      href: '/settings/connected-apps?app=prime',
      kind: 'review',
      reviewTotal: 3,
      serviceNames: 'Prime Video',
      tone: 'calm',
    });
    expect(review.history).toBeNull();
    expect(review.connectedApp).toEqual({ service: 'prime' });
    expect(
      appSyncNoteOf({
        count: 2,
        firstName: 'BBC iPlayer',
        href: '/settings/connected-apps?app=bbc',
        kind: 'multiple-need-you',
        tone: 'need',
      }).connectedApp,
    ).toEqual({ service: 'bbc' });
  });
});
