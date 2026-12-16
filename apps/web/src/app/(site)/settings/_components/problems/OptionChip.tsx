import { type ReactNode, useCallback } from 'react';

import { CHIP } from './styles';

/**
 * One of a review item's options ("Which one?", a search's results): a
 * pressed-state button, none pressed, so a screen reader hears a group of
 * choices rather than plain actions. Picking one settles the item.
 */
export default function OptionChip<T>({
  children,
  onPick,
  value,
}: Readonly<{
  children: ReactNode;
  onPick: (value: T) => void;
  value: T;
}>) {
  const pick = useCallback(() => onPick(value), [onPick, value]);
  return (
    <button aria-pressed={false} className={CHIP} onClick={pick} type="button">
      {children}
    </button>
  );
}
