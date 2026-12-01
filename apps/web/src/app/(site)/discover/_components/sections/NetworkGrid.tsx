import Link from 'next/link';
import type { ReactNode } from 'react';

import NetworkWordmark from '@/components/ui/network/NetworkWordmark';
import { GhostLine } from '@/components/ui/row/RowGhosts';
import type { HubTileView } from '../../_data/hubTileModel';
import { NETWORK_TILES } from '../../_data/hubTiles';
import TileGhost from '../tile/TileGhost';

/** A network tile's height on desktop: 60 shorter than Duration's */
export const NETWORK_TILE_HEIGHT = 'h-50';

/** The phone's logo is 17px tall: its file at 2× */
const LOGO_HEIGHT_2X = 34;

const STRIP_CARD =
  'flex h-20 flex-col items-center justify-center gap-2 rounded-12 bg-white/4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.07)]';

/** The logo, 17px tall, its width from its own ratio before it loads */
function StripWordmark({
  name,
  wordmark,
}: Readonly<{
  name: string;
  wordmark: NonNullable<HubTileView['wordmark']>;
}>) {
  const width = Math.round(LOGO_HEIGHT_2X * wordmark.ratio);
  const sizes = `${Math.round((LOGO_HEIGHT_2X / 2) * wordmark.ratio)}px`;
  return (
    <NetworkWordmark
      alt={name}
      className="h-4.25 w-auto max-w-18"
      height={LOGO_HEIGHT_2X}
      silhouette={wordmark.silhouette}
      sizes={sizes}
      src={wordmark.src}
      width={width}
    />
  );
}

/** A phone's network: its logo (or name) and count, no art, like a streaming-service picker */
export function NetworkLogo({ tile }: Readonly<{ tile: HubTileView }>) {
  const { wordmark } = tile;
  return (
    <Link className={STRIP_CARD} href={tile.href}>
      {wordmark ? (
        <StripWordmark name={tile.name} wordmark={wordmark} />
      ) : (
        <span className="text-meta font-semibold">{tile.name}</span>
      )}
      <span className="text-[11.5px] leading-4 whitespace-nowrap text-white/60">
        {tile.line}
      </span>
    </Link>
  );
}

/**
 * The networks under today's Essentials. Desktop: five tiles, each its
 * wordmark in the name's place, the last "All networks"; a phone: the four
 * networks' logos in one strip ("All" is the section's pill).
 */
export default function NetworkGrid({
  logos,
  tiles,
}: Readonly<{
  logos: ReadonlyArray<ReactNode>;
  tiles: ReadonlyArray<ReactNode>;
}>) {
  return (
    <>
      <div className="grid grid-cols-5 gap-4 max-md:hidden">{tiles}</div>
      <div className="grid grid-cols-4 gap-2 md:hidden">{logos}</div>
    </>
  );
}

/** The networks while their counts and logos load */
export function NetworkSkeleton() {
  const tiles = NETWORK_TILES.map((entry) => (
    <TileGhost
      className={NETWORK_TILE_HEIGHT}
      key={entry.href}
      size="compact"
    />
  ));
  const logos = NETWORK_TILES.slice(0, -1).map((entry) => (
    <span className={`${STRIP_CARD} px-3`} key={entry.href}>
      <GhostLine className="h-4.25" look="loading" width="w-full" />
      <GhostLine className="h-4" look="loading" width="w-2/3" />
    </span>
  ));
  return (
    <div aria-busy data-placeholder="networks">
      <NetworkGrid logos={logos} tiles={tiles} />
    </div>
  );
}
