'use client';

import Image from 'next/image';
import { useState } from 'react';

import HeroArt from '@/components/background/HeroArt';
import { ambientSource } from '@/components/background/heroShade';
import { toPageColor } from '@/components/background/pageColor';
import CrossFade from '@/components/motion/CrossFade';

/** The opening's full-viewport backdrop: never capped at 900px so tall windows show zero seam */
const HERO_BOX = 'pointer-events-none absolute inset-0 -z-10 overflow-hidden';

/** Full-height blurred atmosphere for steps 1–5 (prototype `.atmo` + `.atmo-fade`) */
const ATMO_BOX = 'pointer-events-none absolute inset-0 -z-10';

const ATMO_STICKY = 'sticky top-0 h-dvh w-full overflow-hidden';

const ATMO_IMAGE =
  'absolute inset-0 size-full scale-[1.22] select-none object-cover [filter:blur(60px)_saturate(1.35)_brightness(.5)]';

const ATMO_FADE =
  'absolute inset-0 bg-[linear-gradient(180deg,rgb(10_13_14/.3),rgb(10_13_14/.58)_65%,rgb(10_13_14/.82))]';

export type Art = Readonly<{ color: string | null; image: string }>;

/**
 * The welcome's ground: on the opening (`sharp`), the full-viewport backdrop
 * dissolving seamlessly into the page colour; on every step after, the
 * viewport-locked heavily blurred atmosphere (matching prototype `.atmo` +
 * `.atmo-fade`), crossfading when the series in focus changes. Uses sticky
 * positioning inside the page container (never `fixed`: Safari colours its bar
 * from a fixed element at the top, DESIGN.md).
 */
export default function Ground({
  art,
  sharp = false,
}: Readonly<{ art: Art | null; sharp?: boolean }>) {
  const [hasShownSharp, setHasShownSharp] = useState(sharp);
  if (sharp && !hasShownSharp) {
    setHasShownSharp(true);
  }
  if (!art) {
    return null;
  }
  const color = toPageColor(art.color ?? undefined);
  const ambient = ambientSource(art.image);
  const showHero = sharp || hasShownSharp;
  const heroImage = showHero ? (
    <Image
      alt=""
      className="object-cover object-top"
      fill
      loading="eager"
      sizes="100vw"
      src={art.image}
    />
  ) : null;
  // Keep the blurred atmosphere + gradient always mounted underneath so the
  // browser fetches and blurs `ambient` during Intro; clicking Start simply
  // dissolves the sharp hero layer away with zero delayed blur/gradient pop-in.
  const heroClass = sharp
    ? `${HERO_BOX} opacity-100 transition-opacity duration-500 ease-out`
    : `${HERO_BOX} opacity-0 transition-opacity duration-500 ease-out`;
  return (
    <>
      <div aria-hidden="true" className={ATMO_BOX}>
        <div className={ATMO_STICKY}>
          <CrossFade
            className="relative size-full"
            frame="size-full"
            swapKey={art.image}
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
      </div>
      {showHero ? (
        <div aria-hidden="true" className={heroClass}>
          <CrossFade
            className="relative size-full"
            frame="size-full"
            swapKey={art.image}
          >
            <HeroArt color={color} image={art.image} kind="show">
              {heroImage}
            </HeroArt>
            <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[45%] bg-[linear-gradient(0deg,var(--color-page),color-mix(in_srgb,var(--color-page)_75%,transparent)_45%,transparent)] md:hidden" />
          </CrossFade>
        </div>
      ) : null}
    </>
  );
}
