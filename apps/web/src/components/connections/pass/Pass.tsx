import type { AppBrandColours } from '@tvseri.es/schemas';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';

import cn from '@/lib/cn';
import { passVars } from '@/lib/connections/passVars';
import { type FacePictures, FacePicturesContext } from './FacePicturesContext';
import type { WalletSlot } from './WalletContext';

/**
 * A service's pass (`DESIGN.md`, Connected apps): its brand's ground with a
 * lit corner, as tall as its content, the same in the stack, moving and
 * opened. Never less than 94, so a head alone still reaches under the next
 * pass. A container, so its face lays across from 500 wide
 * (`@min-[500px]/pass`) on every page. The head and the zone are its
 * children (`PassHead`, then the body).
 */
export default function Pass({
  children,
  colours,
  onPress,
}: Readonly<{
  children: ReactNode;
  colours: AppBrandColours;
  /** A press on it that nothing on it took (the panel's copy: back) */
  onPress?: (event: MouseEvent<HTMLElement>) => void;
}>) {
  const style = passVars(colours) as CSSProperties;
  return (
    // The keyboard's way is the bar's Back and Esc
    <article
      className="pass-ground pass-shade @container/pass relative min-h-[94px] overflow-hidden rounded-[22px] text-white"
      onClick={onPress}
      style={style}
    >
      {children}
    </article>
  );
}

/** A press is likely once its page is drawn */
const facePictures = (
  slot: WalletSlot | null,
  covered: boolean,
): FacePictures => {
  if (!covered || slot?.seen) {
    return 'now';
  }
  return slot?.press === null ? 'never' : 'idle';
};

/**
 * A pass's face in the stack: whole under every head, but there for the
 * viewer only on the last pass and the opened one
 */
export function PassFace({
  children,
  slot,
}: Readonly<{ children: ReactNode; slot: WalletSlot | null }>) {
  const covered = slot !== null && !slot.last && !slot.open;
  const pictures = facePictures(slot, covered);
  return (
    <FacePicturesContext value={pictures}>
      <div data-pass-face="" inert={covered}>
        {children}
      </div>
    </FacePicturesContext>
  );
}

/** The body under the head: 8 below it, 16 at the sides and the foot */
export function PassZone({
  children,
  className,
}: Readonly<{ children: ReactNode; className?: string }>) {
  const classes = cn('pass-face mx-4 mt-2 mb-4', className);
  return <div className={classes}>{children}</div>;
}
