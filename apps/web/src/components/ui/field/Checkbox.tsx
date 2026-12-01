import type { ChangeEvent, ReactNode } from 'react';

import { HIT_Y } from '@/components/ui/button/hitArea';
import { checkGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';

/** The whole line takes the press, reaching 44px tall */
const LABEL = cn(
  'relative flex cursor-pointer items-center gap-2.5 text-meta text-white',
  HIT_Y[12],
);
/**
 * The native box, drawn: a ring, filled white when ticked; the browser's own
 * focus ring stays the keyboard's cue
 */
const BOX =
  'peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-6 shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.45)] transition-[background-color,box-shadow] duration-150 ease-out checked:bg-white checked:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const TICK =
  'pointer-events-none relative text-[#111] opacity-0 transition-opacity duration-150 ease-out peer-checked:opacity-100';

/**
 * A tick box with its label, on one line: a native checkbox (keyboard,
 * screen readers and forms as the browser does them), drawn in the site's
 * look.
 */
export default function Checkbox({
  checked,
  children,
  className,
  onChange,
}: Readonly<{
  checked: boolean;
  children: ReactNode;
  className?: string;
  onChange: (checked: boolean) => void;
}>) {
  const change = (event: ChangeEvent<HTMLInputElement>) =>
    onChange(event.target.checked);
  const classes = cn(LABEL, className);
  return (
    <label className={classes}>
      <span className="relative flex size-5 shrink-0 items-center justify-center">
        <input
          checked={checked}
          className={BOX}
          onChange={change}
          type="checkbox"
        />
        <Icon className={TICK} glyph={checkGlyph} size={13} />
      </span>
      {children}
    </label>
  );
}
