'use client';

import HeroArt from '@/components/background/HeroArt';
import { toPageColor } from '@/components/background/pageColor';
import CrossFade from '@/components/motion/CrossFade';

/** The fade's length: the art's blur dissolves into the page colour below */
const BOX =
  'pointer-events-none absolute inset-x-0 top-0 -z-10 h-[min(100svh,900px)] overflow-hidden';

export type Art = Readonly<{ color: string | null; image: string }>;

/**
 * The welcome's ground: the Spotlight's blurred art (`HeroArt`'s ambient,
 * without the sharp picture), today's top series or the series last in
 * focus, crossfading when it changes. Not fixed: Safari colours its bar
 * from a fixed element at the top (DESIGN.md), so it scrolls with the page.
 */
export default function Ground({ art }: Readonly<{ art: Art | null }>) {
  if (!art) {
    return null;
  }
  const color = toPageColor(art.color ?? undefined);
  return (
    <div aria-hidden="true" className={BOX}>
      <CrossFade className="relative h-[min(100svh,900px)]" swapKey={art.image}>
        <HeroArt color={color} image={art.image} kind="spotlight">
          {null}
        </HeroArt>
      </CrossFade>
    </div>
  );
}
