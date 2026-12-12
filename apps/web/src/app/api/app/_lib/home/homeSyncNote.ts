import 'server-only';

import { type AppHomeMe, WatchSourceSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';

import type { HomeSyncNote } from '@/lib/home/syncNote';
import { syncNoteParts } from '@/lib/home/syncNoteWords';

type AppSyncNote = NonNullable<AppHomeMe['syncNote']>;

/** History's Came from in the note's own link (`?from=bbc-sync`), if any */
const historyFromOf = (href: string) => {
  const from = new URLSearchParams(href.split('?')[1]).get('from');
  return v.is(WatchSourceSchema, from) ? from : null;
};

/**
 * The web's sync note (`planSyncNote`) in the app's words: the same parts
 * the web's link draws, and where it leads: the viewer's History (episodes
 * synced, a quiet sync) or the web's Connected apps (a review, a service
 * that needs them, which the app leaves to the web).
 */
export function appSyncNoteOf(note: HomeSyncNote): AppSyncNote {
  const toHistory = note.kind === 'synced' || note.kind === 'nothing-new';
  return {
    history: toHistory ? { from: historyFromOf(note.href) } : null,
    href: note.href,
    parts: syncNoteParts(note).map((part) =>
      part.kind === 'clock'
        ? { at: part.at, kind: 'clock', text: '' }
        : { at: null, kind: part.kind, text: part.text },
    ),
    tone: note.tone,
  };
}
