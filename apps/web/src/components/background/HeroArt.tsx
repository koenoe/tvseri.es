/** biome-ignore-all assist/source/useSortedAttributes: src should be last */
import type { ReactNode } from 'react';

import cn from '@/lib/cn';

import { ambientSource, type HeroKind, heroShade } from './heroShade';

/**
 * The ambient's box: the hero and `reach` below it, clipping the scaled-up
 * blur, so the glow runs past the hero but never sideways off the page
 */
const AMBIENT =
  'pointer-events-none absolute inset-x-0 top-0 h-[calc(100%+var(--hero-reach))] overflow-hidden md:h-[calc(100%+var(--hero-reach-md))]';

/**
 * Scaled up 18% so the blur's soft edges stay outside the box. Never
 * animated: only the layer around it fades.
 */
const AMBIENT_IMAGE =
  'absolute inset-0 size-full scale-[1.18] select-none object-cover [filter:blur(44px)_saturate(1.4)_brightness(.62)] md:[filter:blur(60px)_saturate(1.4)_brightness(.62)]';

const FADE =
  'absolute inset-0 [background:var(--hero-fade)] md:[background:var(--hero-fade-md)]';

const ART =
  'absolute inset-0 [mask-image:var(--hero-mask)] md:[mask-image:var(--hero-mask-md)]';

/**
 * The tints run as far as the ambient below the hero: a side tint that
 * stopped at the hero's foot would leave a hard line across the glow
 */
const TINT =
  'pointer-events-none absolute bottom-[calc(-1*var(--hero-reach))] [background:var(--hero-tint)] md:bottom-[calc(-1*var(--hero-reach-md))] md:[background:var(--hero-tint-md)]';

/**
 * A hero's artwork under the header, shaded (`heroShade`, G1): bottom to
 * top, the ambient (the same backdrop at 300px, blurred, dimmed, running past
 * the hero and fading into `color`), the sharp art (`children`, the caller's
 * own `<img>`, the LCP) dissolving into it, and the tints. Renders into the
 * hero's box (an absolute, positioned parent); every layer is in `color`, so
 * a crossfading parent fades the whole shade with its picture.
 *
 * The ambient overhangs the hero's foot: whatever follows the hero must paint
 * above it (a positioned row, or a negative z-index on the hero's box).
 */
export default function HeroArt({
  children,
  color,
  image,
  kind,
  tintClassName = 'inset-x-0 top-0',
}: Readonly<{
  /** the sharp art */
  children: ReactNode;
  color: string;
  /** the backdrop's URL (the API's), for the ambient copy */
  image: string | undefined;
  kind: HeroKind;
  /** where the tints start in the hero's box (they run to the ambient's foot): its top by default */
  tintClassName?: string;
}>) {
  const style = heroShade(color, kind);
  const tint = cn(TINT, tintClassName);
  const ambient = image ? ambientSource(image) : null;
  return (
    <div aria-hidden="true" className="absolute inset-0" style={style}>
      {ambient ? (
        <div className={AMBIENT}>
          {/* biome-ignore lint/performance/noImgElement: one fixed 300px TMDB file, no srcset to pick from */}
          <img
            alt=""
            className={AMBIENT_IMAGE}
            decoding="async"
            draggable={false}
            fetchPriority="low"
            loading="eager"
            src={ambient}
          />
          <span className={FADE} />
        </div>
      ) : null}
      <div className={ART}>{children}</div>
      <span className={tint} />
    </div>
  );
}
