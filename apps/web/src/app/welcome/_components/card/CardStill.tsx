'use client';

import Image from 'next/image';
import type { CSSProperties } from 'react';

import { STILL_LAYER } from '@/components/ui/dialog/stillLayer';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { ArtPlaceholder } from '@/components/ui/tile/PosterArt';
import cn from '@/lib/cn';
import type { WelcomeCard } from '@/lib/welcome/card';

/**
 * Soft tinted vignette over the backdrop so the artwork breathes cleanly in the
 * upper-center while edges and the bottom-left glass panel stay high-contrast.
 */
const FOCUS_SCRIM_STYLE: CSSProperties = {
  backgroundImage:
    'linear-gradient(180deg, color-mix(in srgb, var(--color-page) 36%, transparent) 0%, color-mix(in srgb, var(--color-page) 18%, transparent) 38%, color-mix(in srgb, var(--color-page) 86%, black) 100%), radial-gradient(ellipse 75% 70% at 54% 42%, transparent 32%, color-mix(in srgb, var(--color-page) 74%, black) 100%)',
};

const STILL_LAYER_CLASS = cn(
  STILL_LAYER,
  'max-[56rem]:absolute max-[56rem]:inset-x-0 max-[56rem]:top-0 max-[56rem]:h-[62dvh]',
);

/**
 * The focus card's still behind its words: the series' backdrop (a pulse
 * while the card reads, the placeholder when it couldn't), tinted in the
 * page colour, fading into it under the words on a phone
 */
export default function CardStill({
  card,
}: Readonly<{ card: WelcomeCard | null | undefined }>) {
  return (
    <div className={STILL_LAYER_CLASS}>
      {card?.backdrop ? (
        <Image
          alt=""
          className="object-cover object-[center_22%]"
          fill
          loading="eager"
          sizes="(max-width: 639px) 100vw, 1320px"
          src={card.backdrop}
        />
      ) : card === null ? (
        <ArtPlaceholder />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            'block size-full bg-[radial-gradient(ellipse_75%_65%_at_55%_36%,rgb(255_255_255/0.09),transparent_70%)]',
            PULSE,
          )}
        />
      )}
      <span
        aria-hidden="true"
        className="absolute inset-0"
        style={FOCUS_SCRIM_STYLE}
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[65%] bg-[linear-gradient(0deg,var(--color-page),color-mix(in_srgb,var(--color-page)_82%,transparent)_42%,transparent)] min-[56rem]:hidden"
      />
    </div>
  );
}
