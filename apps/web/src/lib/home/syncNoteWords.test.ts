import { describe, expect, it } from 'vitest';

import type { HomeSyncNote } from './syncNote';
import { syncNoteParts } from './syncNoteWords';

const AT = Date.UTC(2026, 11, 8, 5, 12);
const SEP = { kind: 'sep', text: ' · ' } as const;
const text = (value: string) => ({ kind: 'text', text: value }) as const;
const strong = (value: string) => ({ kind: 'strong', text: value }) as const;

const synced = (writtenTotal: number, serviceNames: string): HomeSyncNote => ({
  href: '/u/koen/history?from=bbc-sync',
  kind: 'synced',
  serviceNames,
  syncedAt: AT,
  tone: 'calm',
  writtenTotal,
});

describe('syncNoteParts: the words of Continue watching’s sync note', () => {
  it('says last night’s episodes, one or many, and where they came from', () => {
    expect(syncNoteParts(synced(1, 'BBC iPlayer'))).toEqual([
      { at: AT, kind: 'night' },
      SEP,
      strong('1 episode'),
      text(' from BBC iPlayer'),
    ]);
    expect(syncNoteParts(synced(8, 'Netflix and Prime Video'))).toEqual([
      { at: AT, kind: 'night' },
      SEP,
      strong('8 episodes'),
      text(' from Netflix and Prime Video'),
    ]);
  });

  it('adds what is left to review after the episodes', () => {
    expect(
      syncNoteParts({
        href: '/settings/connected-apps?app=netflix',
        kind: 'synced-and-review',
        reviewTotal: 1234,
        serviceNames: 'Netflix',
        syncedAt: AT,
        tone: 'calm',
        writtenTotal: 6,
      }),
    ).toEqual([
      { at: AT, kind: 'night' },
      SEP,
      strong('6 episodes'),
      text(' from Netflix'),
      SEP,
      strong('1,234 to review'),
    ]);
  });

  it('says what is left to review when nothing came in', () => {
    expect(
      syncNoteParts({
        href: '/settings/connected-apps?app=prime',
        kind: 'review',
        reviewTotal: 3,
        serviceNames: 'Prime Video',
        tone: 'calm',
      }),
    ).toEqual([strong('3 to review'), text(' from Prime Video')]);
  });

  it('names a service that needs you, and what to do', () => {
    const problem = (
      problem: 'profile-changed' | 'signed-out' | 'sync-stopped',
    ) =>
      syncNoteParts({
        href: '/settings/connected-apps?app=netflix',
        kind: 'problem',
        problem,
        serviceName: 'Netflix',
        tone: 'need',
      });
    expect(problem('signed-out')).toEqual([
      strong('Netflix signed you out'),
      SEP,
      text('reconnect'),
    ]);
    expect(problem('profile-changed')).toEqual([
      strong('Netflix changed profile'),
      SEP,
      text('switch back'),
    ]);
    expect(problem('sync-stopped')).toEqual([
      strong('Netflix sync stopped'),
      SEP,
      text('check'),
    ]);
  });

  it('counts several services that need you, the first named', () => {
    expect(
      syncNoteParts({
        count: 2,
        firstName: 'BBC iPlayer',
        href: '/settings/connected-apps?app=bbc',
        kind: 'multiple-need-you',
        tone: 'need',
      }),
    ).toEqual([strong('2 services need you'), SEP, text('BBC iPlayer first')]);
  });

  it('a quiet sync says when it ran, on the viewer’s clock', () => {
    const at = Date.UTC(2026, 11, 8, 5, 12);
    expect(
      syncNoteParts({
        href: '/u/koen/history',
        kind: 'nothing-new',
        syncedAt: at,
        tone: 'calm',
      }),
    ).toEqual([
      text('Synced '),
      { at, kind: 'clock' },
      SEP,
      text('nothing new'),
    ]);
  });
});
