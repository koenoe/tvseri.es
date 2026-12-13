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

/** The service whose Connected apps card the web's link opens (`?app=`), if any */
const connectedAppOf = (href: string) => {
  const [path, query = ''] = href.split('?');
  return path === '/settings/connected-apps'
    ? new URLSearchParams(query).get('app')
    : null;
};

/**
 * The web's sync note (`planSyncNote`) in the app's words: the same parts
 * the web's link draws, and where it leads: the viewer's History (episodes
 * synced, a quiet sync) or Connected apps at a service's card (a review, a
 * service that needs them).
 */
export function appSyncNoteOf(note: HomeSyncNote): AppSyncNote {
  const toHistory = note.kind === 'synced' || note.kind === 'nothing-new';
  return {
    app: toHistory ? null : connectedAppOf(note.href),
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
