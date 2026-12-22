import { formatGrouped, plural } from '@tvseri.es/utils';

import { formatWhen } from '@/lib/format/when';

import {
  type HomeSyncNote,
  RECENT_SYNC_MS,
  type SyncProblemKind,
} from './syncNote';

/** Plain words, the bold ones, or the quiet " · " between them */
export type WordsPart = Readonly<{
  kind: 'sep' | 'strong' | 'text';
  text: string;
}>;

/**
 * One piece of the sync note's line: words, the time a quiet sync ran (on the viewer's own clock,
 * so the reader formats it) or when the episodes came in (`syncedNight`)
 */
export type SyncNotePart =
  | WordsPart
  | Readonly<{ at: number; kind: 'clock' | 'night' }>;

const SEP: SyncNotePart = { kind: 'sep', text: ' · ' };
const text = (value: string): SyncNotePart => ({ kind: 'text', text: value });
const strong = (value: string): SyncNotePart => ({
  kind: 'strong',
  text: value,
});

const PROBLEM_TAIL: Readonly<Record<SyncProblemKind, string>> = {
  'profile-changed': 'changed profile',
  'signed-out': 'signed you out',
  'sync-stopped': 'sync stopped',
};

const PROBLEM_ACTION: Readonly<Record<SyncProblemKind, string>> = {
  'profile-changed': 'switch back',
  'signed-out': 'reconnect',
  'sync-stopped': 'check',
};

/**
 * The app has no browser to switch the profile back in: its card offers
 * Connect again, where the member signs in and picks the profile
 */
const APP_ACTION: Readonly<Partial<Record<SyncProblemKind, string>>> = {
  'profile-changed': 'reconnect',
};

/**
 * "Last night" for as long as the note is planned for; the day after that,
 * which only the native app gets to say, from an answer it kept. A rule it
 * ports (`contract/rules/relative-date/syncedNight`).
 */
export const syncedNight = (at: number, now: number): string =>
  now - at <= RECENT_SYNC_MS ? 'Last night' : formatWhen(at, now);

/**
 * The words of Continue watching's sync note ("Last night · 1 episode from
 * BBC iPlayer"), shared by the web's link (`SyncNoteLink`) and the app's
 * answer, so both say the same.
 */
export function syncNoteParts(
  note: HomeSyncNote,
  client: 'app' | 'web' = 'web',
): ReadonlyArray<SyncNotePart> {
  switch (note.kind) {
    case 'multiple-need-you':
      return [
        strong(`${note.count} services need you`),
        SEP,
        text(`${note.firstName} first`),
      ];
    case 'problem':
      return [
        strong(`${note.serviceName} ${PROBLEM_TAIL[note.problem]}`),
        SEP,
        text(
          (client === 'app' ? APP_ACTION[note.problem] : undefined) ??
            PROBLEM_ACTION[note.problem],
        ),
      ];
    case 'synced-and-review':
      return [
        { at: note.syncedAt, kind: 'night' },
        SEP,
        strong(plural(note.writtenTotal, 'episode')),
        text(` from ${note.serviceNames}`),
        SEP,
        strong(`${formatGrouped(note.reviewTotal)} to review`),
      ];
    case 'synced':
      return [
        { at: note.syncedAt, kind: 'night' },
        SEP,
        strong(plural(note.writtenTotal, 'episode')),
        text(` from ${note.serviceNames}`),
      ];
    case 'review':
      return [
        strong(`${formatGrouped(note.reviewTotal)} to review`),
        text(` from ${note.serviceNames}`),
      ];
    case 'nothing-new':
      return [
        text('Synced '),
        { at: note.syncedAt, kind: 'clock' },
        SEP,
        text('nothing new'),
      ];
  }
}
