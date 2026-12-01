import {
  CONNECTION_SERVICES,
  type ConnectionService,
} from '@tvseri.es/schemas';

import type { ComponentType } from 'react';

import AppleTvLogo from '@/components/brand/logos/AppleTvLogo';
import BbcIplayerLogo from '@/components/brand/logos/BbcIplayerLogo';
import DisneyPlusLogo from '@/components/brand/logos/DisneyPlusLogo';
import HboMaxLogo from '@/components/brand/logos/HboMaxLogo';
import NetflixLogo from '@/components/brand/logos/NetflixLogo';
import ParamountPlusLogo from '@/components/brand/logos/ParamountPlusLogo';
import PrimeVideoLogo from '@/components/brand/logos/PrimeVideoLogo';

/**
 * Columns step by a wordmark's width plus the 10px gap the logos always had,
 * so each column's left edge lines up with the text above; rows by the
 * 18px logos plus 8px.
 */
const COLUMN = 33.4;
const ROW = 26;
const PER_ROW = 3;

/**
 * Each logo, its box in the drawing's units, `dy` setting a wordmark on its
 * row's middle, and its ink. Every service needs one: a new service doesn't
 * compile until it is sized here. The logos are imported one by one, not
 * through `APP_TILES`, which brings Plex's too.
 */
const GLYPHS: Readonly<
  Record<
    ConnectionService,
    Readonly<{
      dy: number;
      height: number;
      ink: string;
      Logo: ComponentType<Readonly<{ className: string }>>;
      width: number;
    }>
  >
> = {
  appletv: {
    dy: 0,
    height: 18,
    ink: 'text-appletv-mark',
    Logo: AppleTvLogo,
    width: 18,
  },
  bbc: {
    dy: 0,
    height: 18,
    ink: 'text-iplayer',
    Logo: BbcIplayerLogo,
    width: 18,
  },
  disney: {
    dy: 2.6,
    height: 12.8,
    ink: 'text-disney',
    Logo: DisneyPlusLogo,
    width: 23.4,
  },
  hbomax: {
    dy: 2,
    height: 14,
    ink: 'text-hbomax',
    Logo: HboMaxLogo,
    width: 19.4,
  },
  netflix: {
    dy: 0,
    height: 18,
    ink: 'text-netflix',
    Logo: NetflixLogo,
    width: 18,
  },
  paramount: {
    dy: 1,
    height: 15.9,
    ink: 'text-paramount',
    Logo: ParamountPlusLogo,
    width: 19.4,
  },
  prime: {
    dy: 5,
    height: 8,
    ink: 'text-prime',
    Logo: PrimeVideoLogo,
    width: 23.4,
  },
};

/**
 * The How it works drawing's service node: every connectable service in
 * the order every list shows them, rows of three (more don't fit one line
 * in the across box). Both layouts draw the same block from its top-left
 * corner; a new row grows both nodes (`HowItWorksDrawing`).
 */
export default function WatchHistoryLogos({
  x,
  y,
}: Readonly<{ x: number; y: number }>) {
  return CONNECTION_SERVICES.map((id, index) => {
    const { dy, height, ink, Logo, width } = GLYPHS[id];
    const column = index % PER_ROW;
    const row = Math.floor(index / PER_ROW);
    return (
      <svg
        height={height}
        key={id}
        width={width}
        x={x + column * COLUMN}
        y={y + row * ROW + dy}
      >
        <Logo className={ink} />
      </svg>
    );
  });
}
