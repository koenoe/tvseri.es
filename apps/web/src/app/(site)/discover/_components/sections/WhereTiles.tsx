import { getWhereHubTiles } from '@/lib/discover/hub/loaders';
import type { HubTileView } from '@/lib/discover/hubTileModel';
import { SECTION_GLYPHS } from '../sectionGlyphs';
import HubTile from '../tile/HubTile';
import WherePair, {
  WHERE_LEAD,
  WHERE_REST,
  type WhereHalf,
  WhereRow,
} from './WherePair';

const halfOf = (
  tiles: ReadonlyArray<HubTileView>,
  half: 'country' | 'language',
): WhereHalf => {
  // the last tile is the half's "All" page: a pill or a row, not a tile
  const shown = tiles.slice(0, -1);
  const last = tiles.at(-1);
  return {
    all: { href: last?.href ?? `/${half}`, name: last?.name ?? '' },
    rows: shown.map((tile) => <WhereRow key={tile.href} tile={tile} />),
    tiles: shown.map((tile, index) => (
      <HubTile
        calmGlyph={SECTION_GLYPHS[half]}
        className={index === 0 ? WHERE_LEAD : WHERE_REST}
        key={tile.href}
        size={index === 0 ? 'big' : 'compact'}
        tile={tile}
      />
    )),
  };
};

export default async function WhereTiles() {
  const { country, language } = await getWhereHubTiles();
  const halves = {
    country: halfOf(country, 'country'),
    language: halfOf(language, 'language'),
  };
  return <WherePair halves={halves} />;
}
