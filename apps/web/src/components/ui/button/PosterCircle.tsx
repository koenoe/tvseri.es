import type { ReactNode } from 'react';

import { checkGlyph, plusGlyph } from '@/components/ui/icon/glyphs';

export const watchlistGlyph = (isOn: boolean) =>
  isOn ? checkGlyph : plusGlyph;

export type PosterCircleLook = Readonly<{ off: string; on: string }>;

/**
 * The place gives its look, its name (`label`; `title` where it also shows as a
 * tooltip), the glyph (`children`: an `IconSwap`, so + turns into a check with
 * the shared swap) and what a press does.
 */
export default function PosterCircle({
  children,
  isOn,
  label,
  look,
  onClick,
  title,
}: Readonly<{
  children: ReactNode;
  isOn: boolean;
  label: string;
  look: PosterCircleLook;
  onClick: () => void;
  title?: string;
}>) {
  const className = isOn ? look.on : look.off;
  return (
    <button
      aria-label={label}
      aria-pressed={isOn}
      className={className}
      onClick={onClick}
      title={title}
      type="button"
    >
      {children}
    </button>
  );
}
