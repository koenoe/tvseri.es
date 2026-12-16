'use client';

import { useCallback, useId, useRef, useState } from 'react';

import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';

import ComboboxSkeleton from './ComboboxSkeleton';

// The list loads the first time it opens (or when the pointer reaches
// Change); its flags load as their rows are drawn. A plain loader, not
// `next/dynamic`: a chunk that failed to load is tried again on the next open.
const combobox = createLoader(() =>
  import('./CountryCombobox').then((module) => module.default),
);

/**
 * The region's Change button and the country list it folds open, Settings'
 * and the welcome's alike: a pick runs `onPick`, closes the list and hands
 * focus back to Change. Each place draws the button and the fold its own way.
 */
export function useRegionPicker(
  region: string,
  onPick: (code: string) => void,
) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  // a failed chunk keeps the skeleton; the next open loads it again
  const [CountryCombobox] = useLoader(combobox, open);

  const toggle = useCallback(() => setOpen((value) => !value), []);
  const close = useCallback(() => {
    setOpen(false);
    button.current?.focus();
  }, []);
  const pick = useCallback(
    (code: string) => {
      onPick(code);
      close();
    },
    [close, onPick],
  );

  // Only while the list is there to point at (not its skeleton)
  const controls = open && CountryCombobox ? id : undefined;
  // The skeleton hands over to the list in place, at once (no fade): both
  // are 348px
  const list = CountryCombobox ? (
    <CountryCombobox id={id} onClose={close} onPick={pick} selected={region} />
  ) : (
    <ComboboxSkeleton />
  );
  return { button, controls, list, open, preload: combobox.preload, toggle };
}
