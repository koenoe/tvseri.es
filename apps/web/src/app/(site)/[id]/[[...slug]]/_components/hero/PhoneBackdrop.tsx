'use client';

import { getBackgroundImageProps } from '@/components/background/BackgroundImage';
import { useBackground } from '@/components/background/BackgroundProvider';
import HeroArt from '@/components/background/HeroArt';

/**
 * The phone hero's backdrop: 520px of art from the top of the screen, behind
 * the header and the title, dissolving into its own glow at its foot, where
 * the title sits (the hero shade, `HeroArt`: the glow runs on under the title
 * and fades into the page colour), instead of the page's full-screen one
 * (hidden below 768px on this page). Behind the hero's content (`-z-10`), so
 * the glow under it never covers it. Reads the background store, so an
 * admin's live pick and Back restores show here too. Same `src`/`srcSet`/
 * `sizes` as the page backdrop: one download.
 */
export default function PhoneBackdrop() {
  const image = useBackground((state) => state.backgroundImage);
  const color = useBackground((state) => state.backgroundColor);
  if (!image) {
    return null;
  }
  const props = getBackgroundImageProps(image);
  return (
    <div className="pointer-events-none absolute inset-x-0 -top-16 -z-10 h-[520px] md:hidden">
      <HeroArt color={color} image={image} kind="show">
        {/* biome-ignore lint/performance/noImgElement: the page backdrop's own srcset through the TMDB loader */}
        <img
          alt=""
          className="size-full object-cover object-top"
          decoding="async"
          fetchPriority="high"
          sizes={props.sizes}
          src={props.src}
          srcSet={props.srcSet}
        />
      </HeroArt>
    </div>
  );
}
