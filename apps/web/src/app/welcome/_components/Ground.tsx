'use client';

import type { Variants } from 'motion/react';
import Image from 'next/image';
import { useState } from 'react';

import HeroArt from '@/components/background/HeroArt';
import { ambientSource } from '@/components/background/heroShade';
import { toPageColor } from '@/components/background/pageColor';
import CrossFade from '@/components/motion/CrossFade';
import { EASE_OUT } from '@/components/motion/ease';

/** The opening's full-viewport backdrop: never capped at 900px so tall windows show zero seam */
const HERO_BOX = 'pointer-events-none absolute inset-0 -z-10 overflow-hidden';

/** Full-height blurred atmosphere for steps 1–5 (prototype `.atmo` + `.atmo-fade`) */
const ATMO_BOX = 'pointer-events-none absolute inset-0 -z-10 overflow-hidden';

const ATMO_IMAGE =
  'absolute inset-0 size-full scale-[1.22] select-none object-cover [filter:blur(60px)_saturate(1.35)_brightness(.5)]';

const ATMO_FADE =
  'absolute inset-0 bg-[linear-gradient(180deg,rgb(10_13_14/.3),rgb(10_13_14/.58)_65%,rgb(10_13_14/.82))]';

/** Opacity-only crossfade: never translates full-viewport `blur(60px)` layers. */
const ATMO_VARIANTS: Variants = {
  from: { opacity: 0 },
  in: { opacity: 1, transition: { duration: 0.45, ease: EASE_OUT } },
  out: { opacity: 0, transition: { duration: 0.35, ease: EASE_OUT } },
};

export type Art = Readonly<{ color: string | null; image: string }>;

/**
 * The welcome's ground: on the opening (`sharp`), the full-viewport backdrop
 * dissolving seamlessly into the page colour; on every step after, the
 * viewport-locked heavily blurred atmosphere (matching prototype `.atmo` +
 * `.atmo-fade`), crossfading via opacity only when the focused series changes.
 * Unmounts the sharp `100vw` hero layer once the Intro fade-out finishes so
 * later poster taps never trigger hidden full-bleed image downloads.
 */
export default function Ground({
  art,
  sharp = false,
}: Readonly<{ art: Art | null; sharp?: boolean }>) {
  // Freeze the sharp hero art while fading out so leaving Intro never swaps
  // or downloads a new `100vw` image behind `opacity-0`.
  const [hero, setHero] = useState<Art | null>(() => (sharp ? art : null));
  if (sharp && art && hero !== art) {
    setHero(art);
  }
  if (!art) {
    return null;
  }
  const ambient = ambientSource(art.image);
  const showHero = sharp || hero !== null;
  const heroArt = sharp ? art : hero;
  const heroColor = heroArt ? toPageColor(heroArt.color ?? undefined) : null;
  const heroImage = heroArt ? (
    <Image
      alt=""
      className="object-cover object-top"
      fill
      loading="eager"
      sizes="100vw"
      src={heroArt.image}
    />
  ) : null;
  const heroClass = sharp
    ? `${HERO_BOX} opacity-100 transition-opacity duration-500 ease-out`
    : `${HERO_BOX} opacity-0 transition-opacity duration-500 ease-out`;
  const clearHiddenHero = () => {
    if (!sharp) {
      setHero(null);
    }
  };
  return (
    <>
      <div aria-hidden="true" className={ATMO_BOX}>
        <CrossFade
          className="relative size-full"
          frame="size-full"
          swapKey={art.image}
          variants={ATMO_VARIANTS}
        >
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
      {showHero && heroArt && heroColor ? (
        <div
          aria-hidden="true"
          className={heroClass}
          onTransitionEnd={clearHiddenHero}
        >
          <CrossFade
            className="relative size-full"
            frame="size-full"
            swapKey={heroArt.image}
            variants={ATMO_VARIANTS}
          >
            <HeroArt color={heroColor} image={heroArt.image} kind="show">
              {heroImage}
            </HeroArt>
            <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[45%] bg-[linear-gradient(0deg,var(--color-page),color-mix(in_srgb,var(--color-page)_75%,transparent)_45%,transparent)] md:hidden" />
          </CrossFade>
        </div>
      ) : null}
    </>
  );
}
