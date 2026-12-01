'use client';

import { useState } from 'react';

import type { Loader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import useOpenedOnce from '@/lib/lazy/useOpenedOnce';

import useBackCloses from './useBackCloses';

/**
 * A sheet whose code loads with its first press (`createLoader`): `show`
 * loads it and opens it; `Sheet` is its component once it has been opened
 * and its code is in (null before), kept mounted after so it can animate
 * out; Back closes it, as every side panel without a URL, and so does
 * `onOpenChange(false)` (✕, Escape, the dim), going back over the entry it
 * pushed. The show page's cast & crew and Your circle, the synopsis and the
 * biography.
 */
export default function useLazySheet<T>(loader: Loader<T>) {
  const [open, setOpen] = useState(false);
  const opened = useOpenedOnce(open);
  const [loaded, load] = useLoader(loader, open);
  const dismiss = useBackCloses(open, () => setOpen(false));
  const onOpenChange = (next: boolean) => {
    if (!next) {
      dismiss();
    }
  };
  const show = () => {
    load();
    setOpen(true);
  };
  return { onOpenChange, open, Sheet: opened ? loaded : null, show } as const;
}
