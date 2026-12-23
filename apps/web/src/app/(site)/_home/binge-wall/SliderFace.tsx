import type { ReactNode } from 'react';

import cn from '@/lib/cn';

import { SLIDER_DOT, SLIDER_NAME, SLIDER_RAIL } from './layout';

/** "This weekend", and "Weekend" where the four don't fit side by side */
export type WallNames = Readonly<{ long: string; short: string }>;

/** The first name starts on its dot and the last ends on it; the rest are centred under theirs */
const placeOf = (index: number, count: number) => {
  if (index === 0) {
    return { className: 'left-0', left: undefined };
  }
  if (index === count - 1) {
    return { className: 'right-0', left: undefined };
  }
  return { className: '-translate-x-1/2', left: along(index, count) };
};

/** A wall's place on the rail, which starts and ends 8px in */
const along = (index: number, count: number) =>
  `calc(8px + (100% - 16px) * ${index / (count - 1)})`;

/**
 * The slider without its knob: the rail, a dot for every wall and its name.
 * Where the names wouldn't fit side by side (a 320 screen) they drop "This".
 */
export default function SliderFace({
  children,
  level,
  names,
}: Readonly<{
  children?: ReactNode;
  level: number;
  names: ReadonlyArray<WallNames>;
}>) {
  return (
    <span aria-hidden="true" className="@container absolute inset-0 block">
      <span className={SLIDER_RAIL} />
      {names.map(({ long, short }, index) => {
        const { className, left } = placeOf(index, names.length);
        const name = cn(
          SLIDER_NAME,
          className,
          index === level ? 'font-semibold text-white' : 'text-white/60',
        );
        const dot = { left: along(index, names.length) };
        const place = left ? { left } : undefined;
        return (
          <span key={long}>
            <span className={SLIDER_DOT} style={dot} />
            <span className={name} style={place}>
              <span className="@min-[340px]:hidden">{short}</span>
              <span className="@max-[340px]:hidden">{long}</span>
            </span>
          </span>
        );
      })}
      {children}
    </span>
  );
}
