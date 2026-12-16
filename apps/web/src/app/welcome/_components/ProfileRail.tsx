'use client';

import type { AppWelcomeTile } from '@tvseri.es/schemas';
import Image from 'next/image';

import { ArtPlaceholder } from '@/components/ui/tile/PosterArt';

export type RailTile = Readonly<
  Pick<AppWelcomeTile, 'poster' | 'seriesId' | 'title'>
>;

/**
 * Compact horizontal poster rail shared by Username's live profile preview,
 * History's "Brought in" strip, and non-Chromium's "On your profile so far".
 */
export default function ProfileRail({
  tiles,
}: Readonly<{ tiles: ReadonlyArray<RailTile> }>) {
  if (tiles.length === 0) {
    return null;
  }
  return (
    <ul className="flex gap-2.5 overflow-x-auto overscroll-x-contain pb-1 scrollbar-none">
      {tiles.slice(0, 12).map((tile) => (
        <li
          className="image-rim relative aspect-2/3 w-14 shrink-0 overflow-hidden rounded-8 bg-white/5"
          key={tile.seriesId}
          title={tile.title}
        >
          {tile.poster ? (
            <Image
              alt={tile.title}
              className="object-cover"
              fill
              sizes="56px"
              src={tile.poster}
            />
          ) : (
            <ArtPlaceholder />
          )}
        </li>
      ))}
    </ul>
  );
}

/** A rail under its overline heading ("Brought in · 4"); nothing while empty */
export function RailSection({
  heading,
  tiles,
}: Readonly<{ heading: string; tiles: ReadonlyArray<RailTile> }>) {
  if (tiles.length === 0) {
    return null;
  }
  return (
    <section className="flex flex-col gap-4 pt-4">
      <h2 className="text-overline text-white/60 tabular-nums uppercase">
        {heading}
      </h2>
      <ProfileRail tiles={tiles} />
    </section>
  );
}
