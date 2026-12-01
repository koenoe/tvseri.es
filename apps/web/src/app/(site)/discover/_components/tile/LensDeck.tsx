import Image from 'next/image';

import cn from '@/lib/cn';

// The fan: the two back posters at 86%, turned 9°
// and pushed out 46% (12° and 56% on hover); the front one straight.
const BACK = [
  '-translate-x-[46%] -rotate-9 scale-86 opacity-75 group-hover/tile:-translate-x-[56%] group-hover/tile:-rotate-12',
  'translate-x-[46%] rotate-9 scale-86 opacity-75 group-hover/tile:translate-x-[56%] group-hover/tile:rotate-12',
  '',
] as const;

/**
 * One fan, two sizes (owner, 1 Dec): 88 × 132 on desktop's tall tiles,
 * 72 × 108 on Network's tiles, 60px shorter, so it stays clear of the
 * wordmark; 64 × 96 on every phone tile. Duration's doors keep the phone's
 * height until lg, so their fan steps up there (`fromLg`), not at md.
 */
const DECK = {
  fromLg: 'lg:top-4 lg:h-33 lg:w-22',
  regular: 'md:top-4 md:h-33 md:w-22',
  short: 'md:top-3 md:h-27 md:w-18',
} as const;

const SIZES = { fromLg: '88px', regular: '88px', short: '72px' } as const;

export type DeckSize = keyof typeof DECK;

/** Three posters fanned at the top of a lens tile (decorative) */
export default function LensDeck({
  loading,
  posters,
  size,
}: Readonly<{
  loading: 'eager' | 'lazy';
  posters: ReadonlyArray<string | null>;
  size: DeckSize;
}>) {
  const deckClass = cn(
    'absolute top-3 left-1/2 h-24 w-16 -translate-x-1/2',
    DECK[size],
  );
  return (
    <span aria-hidden className={deckClass}>
      {posters.map((poster, index) => {
        const posterClass = cn(
          'absolute inset-0 overflow-hidden rounded-6 bg-white/5 shadow-[0_18px_30px_-12px_rgb(0_0_0/0.85)] transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] image-rim md:rounded-8',
          BACK[index],
        );
        return (
          <span className={posterClass} key={index}>
            {poster ? (
              <Image
                alt=""
                className="object-cover"
                fill
                loading={loading}
                sizes={SIZES[size]}
                src={poster}
              />
            ) : null}
          </span>
        );
      })}
    </span>
  );
}
