'use client';

import Image from 'next/image';

import HeroArt from '@/components/background/HeroArt';
import { ambientSource } from '@/components/background/heroShade';
import { toPageColor } from '@/components/background/pageColor';
import CrossFade from '@/components/motion/CrossFade';

/** The opening's fade length: the sharp Spotlight art dissolves into the page colour */
const HERO_BOX =
  'pointer-events-none absolute inset-x-0 top-0 -z-10 h-[min(100svh,900px)] overflow-hidden';

/** Full-height blurred atmosphere for steps 1–5 (prototype `.atmo` + `.atmo-fade`) */
const ATMO_BOX = 'pointer-events-none absolute inset-0 -z-10 overflow-hidden';

const ATMO_IMAGE =
  'absolute inset-0 size-full scale-[1.22] select-none object-cover [filter:blur(60px)_saturate(1.35)_brightness(.5)]';

const ATMO_FADE =
  'absolute inset-0 bg-[linear-gradient(180deg,rgb(10_13_14/.15),rgb(10_13_14/.55)_70%,rgb(10_13_14/.8))]';

export type Art = Readonly<{ color: string | null; image: string }>;

/**
 * The welcome's ground: on the opening (`sharp`), the full-bleed Spotlight
 * backdrop dissolving into the page colour; on every step after, the
 * full-height heavily blurred atmosphere (matching the prototype's `.atmo` +
 * `.atmo-fade`), crossfading when the series in focus changes. Not fixed:
 * Safari colours its bar from a fixed element at the top (DESIGN.md), so it
 * scrolls with the page.
 */
export default function Ground({
  art,
  sharp = false,
}: Readonly<{ art: Art | null; sharp?: boolean }>) {
  if (!art) {
    return null;
  }
  const swapKey = `${art.image}:${sharp ? 'sharp' : 'blur'}`;
  if (sharp) {
    const color = toPageColor(art.color ?? undefined);
    const heroImage = (
      <Image
        alt=""
        className="object-cover object-top"
        fill
        loading="eager"
        sizes="100vw"
        src={art.image}
      />
    );
    return (
      <div aria-hidden="true" className={HERO_BOX}>
        <CrossFade className="relative h-[min(100svh,900px)]" swapKey={swapKey}>
          <HeroArt color={color} image={art.image} kind="spotlight">
            {heroImage}
          </HeroArt>
        </CrossFade>
      </div>
    );
  }
  const ambient = ambientSource(art.image);
  return (
    <div aria-hidden="true" className={ATMO_BOX}>
      <CrossFade className="relative size-full" swapKey={swapKey}>
        {/* biome-ignore lint/performance/noImgElement: one fixed 300px TMDB file, no srcset to pick from */}
        <img
          alt=""
          className={ATMO_IMAGE}
          decoding="async"
          draggable={false}
          fetchPriority="low"
          loading="eager"
          src={ambient}
        />
        <span className={ATMO_FADE} />
      </CrossFade>
    </div>
  );
}
