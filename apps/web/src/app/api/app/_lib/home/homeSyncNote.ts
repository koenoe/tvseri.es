import 'server-only';

import {
  type AppHomeMe,
  ConnectionServiceSchema,
  WatchSourceSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import type { HomeSyncNote } from '@/lib/home/syncNote';
import { syncNoteParts } from '@/lib/home/syncNoteWords';

type AppSyncNote = NonNullable<AppHomeMe['syncNote']>;

const queryOf = (href: string) => new URLSearchParams(href.split('?')[1]);

/** History's Came from in the note's own link (`?from=bbc-sync`), if any */
const historyFromOf = (href: string) => {
  const from = queryOf(href).get('from');
  return v.is(WatchSourceSchema, from) ? from : null;
};

/** The card the note's link opens (`connectedAppHref`: `?app=bbc`) */
const connectedAppOf = (href: string) => {
  const service = queryOf(href).get('app');
  return v.is(ConnectionServiceSchema, service) ? { service } : null;
};

/**
 * The web's sync note (`planSyncNote`) in the app's words: the same parts
 * the web's link draws, and where it leads: the viewer's History (episodes
 * synced, a quiet sync) or the service's card on Connected apps (a review,
 * a service that needs them), as the web's link does.
 */
export function appSyncNoteOf(note: HomeSyncNote): AppSyncNote {
  const toHistory = note.kind === 'synced' || note.kind === 'nothing-new';
  return {
    connectedApp: toHistory ? null : connectedAppOf(note.href),
    history: toHistory ? { from: historyFromOf(note.href) } : null,
    href: note.href,
    parts: syncNoteParts(note, 'app').map((part) =>
      part.kind === 'clock'
        ? { at: part.at, kind: 'clock', text: '' }
        : { at: null, kind: part.kind, text: part.text },
    ),
    tone: note.tone,
  };
}
