import type { TvSeries } from '@tvseri.es/schemas';

import type { Glyph } from '@/components/ui/icon/types';
import Row from '@/components/ui/row/Row';
import PosterTile from '@/components/ui/tile/PosterTile';

import WatchedOverlay from '@/components/ui/tile/WatchedOverlay';

type Props = Readonly<{
  /** the row's element id (`copyId` on Home) */
  id: string;
  items: ReadonlyArray<TvSeries>;
  /** the parity checks' name (`data-slot`), the same for both copies */
  name: string;
  subtitle?: string;
  subtitleGlyph?: Glyph;
  title: string;
}>;

/**
 * A plain poster row on home (Top Picks, Hidden gems), Watched labels on.
 * No series, no row: a heading over nothing would be a dead section, as
 * Home's other rows step aside (`order.ts`: an empty slot is left out).
 */
export default function PosterRow({ id, items, name, ...heading }: Props) {
  if (items.length === 0) {
    return null;
  }
  return (
    <Row id={id} look="home" name={name} {...heading}>
      {items.map((show) => (
        <PosterTile
          id={show.id}
          key={show.id}
          overlay={<WatchedOverlay id={show.id} />}
          poster={show.posterImage}
          slug={show.slug}
          title={show.title}
        />
      ))}
    </Row>
  );
}
