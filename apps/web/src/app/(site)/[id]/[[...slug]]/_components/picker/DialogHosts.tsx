'use client';

import type { ComponentType } from 'react';

import { createLoader, type Loader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import useOpenedOnce from '@/lib/lazy/useOpenedOnce';
import {
  type PickerRequest,
  type UpToRequest,
  useDialogs,
} from '../../_lib/dialogs';

type Dialog<R> = ComponentType<Readonly<{ request: R | null }>>;

/**
 * A dialog's chunk. One that fails to load (a flaky connection, an old chunk
 * after a deploy) `close`s its request, so nothing waits on a dialog that
 * isn't there (the season line drops its ring) and the next opening loads it
 * again.
 */
export function dialogChunk<R>(
  importer: () => Promise<Dialog<R>>,
  close: () => void,
): Loader<Dialog<R>> {
  return createLoader(() =>
    importer().catch((error: unknown) => {
      close();
      throw error;
    }),
  );
}

// One chunk each: react-day-picker stays out of "I'm up to…"
const datePicker = dialogChunk<PickerRequest>(
  () => import('./DatePicker').then((module) => module.default),
  () => useDialogs.setState({ picker: null }),
);
const upToDialog = dialogChunk<UpToRequest>(
  () => import('./UpToDialog').then((module) => module.default),
  () => useDialogs.setState({ upTo: null }),
);

/** Starts loading the picker's code (the sheet does when it opens). */
export function preloadPicker() {
  datePicker.preload();
}

/** Starts loading "I'm up to…" (the sheet does when it opens). */
export function preloadUpTo() {
  upToDialog.preload();
}

/**
 * One dialog for its `useDialogs` request: its code loads when it first
 * opens (a plain loader, not `lazy()`: a chunk that failed to load leaves it
 * closed instead of taking the page to its error screen), then it stays
 * mounted so closing plays the exit.
 */
export function DialogHost<R>({
  loader,
  request,
}: Readonly<{ loader: Loader<Dialog<R>>; request: R | null }>) {
  const open = request !== null;
  const opened = useOpenedOnce(open);
  const [Loaded] = useLoader(loader, open);
  if (!opened || !Loaded) {
    return null;
  }
  return <Loaded request={request} />;
}

/**
 * The page's two marking dialogs: the date picker, and "I'm up to…" (from
 * the season line's Enter, the sheet's Up to here and the first-tracking
 * prompt).
 */
export default function DialogHosts() {
  const picker = useDialogs((state) => state.picker);
  const upTo = useDialogs((state) => state.upTo);
  return (
    <>
      <DialogHost loader={datePicker} request={picker} />
      <DialogHost loader={upToDialog} request={upTo} />
    </>
  );
}
