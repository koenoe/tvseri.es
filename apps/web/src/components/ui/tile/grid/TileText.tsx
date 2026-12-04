import CaptionFacts from '@/components/ui/tile/caption/CaptionFacts';
import PosterCaption from '@/components/ui/tile/caption/PosterCaption';
import type { TileView } from '@/lib/profile/tileView';
import { FACT_GLYPH } from './factGlyphs';

/** A grid tile's caption: the title and its facts, each with its kind's glyph (a Library tile's, a landing's) */
export default function TileText({
  tile,
}: Readonly<{ tile: Pick<TileView, 'code' | 'meta' | 'title'> }>) {
  const facts = tile.meta.map((fact) => ({
    bare: fact.bare,
    glyph: FACT_GLYPH[fact.kind],
    spoken: fact.spoken,
    text: fact.text,
  }));
  return (
    <PosterCaption title={tile.title}>
      <CaptionFacts code={tile.code} facts={facts} />
    </PosterCaption>
  );
}
