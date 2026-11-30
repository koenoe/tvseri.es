import {
  CONNECTION_SERVICES,
  type ConnectionService,
} from '@tvseri.es/schemas';

import { APP_TILES } from '@/components/brand/appTiles';

/**
 * Columns step by a wordmark's width plus the 10px gap the logos always had,
 * so each column's left edge lines up with the text above; rows by the
 * 18px logos plus 8px.
 */
const COLUMN = 33.4;
const ROW = 26;
const PER_ROW = 3;

/**
 * Each logo's box in the drawing's units, `dy` setting a wordmark on its
 * row's middle, and its ink. Every service needs one: a new service doesn't
 * compile until it is sized here.
 */
const GLYPHS: Readonly<
  Record<
    ConnectionService,
    Readonly<{ dy: number; height: number; ink: string; width: number }>
  >
> = {
  appletv: { dy: 0, height: 18, ink: 'text-appletv', width: 18 },
  bbc: { dy: 0, height: 18, ink: 'text-iplayer', width: 18 },
  disney: { dy: 2.6, height: 12.8, ink: 'text-disney', width: 23.4 },
  hbomax: { dy: 2, height: 14, ink: 'text-hbomax', width: 19.4 },
  netflix: { dy: 0, height: 18, ink: 'text-netflix', width: 18 },
  prime: { dy: 5, height: 8, ink: 'text-prime', width: 23.4 },
};

/**
 * The How it works drawing's service node: every connectable service in
 * the order every list shows them, rows of three (six don't fit one line in
 * either box). Both layouts draw the same block from its top-left corner.
 */
export default function WatchHistoryLogos({
  x,
  y,
}: Readonly<{ x: number; y: number }>) {
  return CONNECTION_SERVICES.map((id, index) => {
    const { Logo } = APP_TILES[id];
    const { dy, height, ink, width } = GLYPHS[id];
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
