'use client';

import Image from 'next/image';

import HeroArt from '@/components/background/HeroArt';
import { toPageColor } from '@/components/background/pageColor';
import CrossFade from '@/components/motion/CrossFade';

/** The fade's length: the art's blur dissolves into the page colour below */
const BOX =
  'pointer-events-none absolute inset-x-0 top-0 -z-10 h-[min(100svh,900px)] overflow-hidden';

export type Art = Readonly<{ color: string | null; image: string }>;

/**
 * The welcome's ground: on the opening (`sharp`), the full-bleed Spotlight
 * backdrop dissolving into the page colour; on every step after, the
 * Spotlight's blurred ambient art alone, crossfading when the series in focus
 * changes. Not fixed: Safari colours its bar from a fixed element at the top
 * (DESIGN.md), so it scrolls with the page.
 */
export default function Ground({
  art,
  sharp = false,
}: Readonly<{ art: Art | null; sharp?: boolean }>) {
  if (!art) {
    return null;
  }
  const color = toPageColor(art.color ?? undefined);
  const swapKey = `${art.image}:${sharp ? 'sharp' : 'blur'}`;
  const heroImage = sharp ? (
    <Image
      alt=""
      className="object-cover object-top"
      fill
      loading="eager"
      sizes="100vw"
      src={art.image}
    />
  ) : null;
  return (
    <div aria-hidden="true" className={BOX}>
      <CrossFade className="relative h-[min(100svh,900px)]" swapKey={swapKey}>
        <HeroArt color={color} image={art.image} kind="spotlight">
          {heroImage}
        </HeroArt>
      </CrossFade>
    </div>
  );
}
