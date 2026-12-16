import type { MoreGenre } from '@tvseri.es/schemas';
import { bookmarkGlyph } from '@/components/ui/icon/glyphs';
import type { Glyph } from '@/components/ui/icon/types';
import LengthFacts from '@/components/ui/meta/LengthFacts';
import Row from '@/components/ui/row/Row';
import BackdropTile from '@/components/ui/tile/BackdropTile';
import { moreGenreTitle } from '@/lib/home/homeCopy';
import { moreGenreLength, watchlistShareLine } from '@/lib/home/personalFormat';
import type { ShowSummary } from '@/lib/series/summaries';

/** The row header takes a plain glyph: the bookmark's outline (watchlist) */
const WATCHLIST_GLYPH: Glyph = { outline: bookmarkGlyph.outline };

/**
 * Under each tile the caption Discover's backdrop tiles carry (`LengthFacts`:
 * episodes, year, length). No genre in it: the row's title names it.
 */
export default function MoreGenreRow({
  data,
}: Readonly<{
  data: MoreGenre &
    Readonly<{ summaries?: Readonly<Record<number, ShowSummary>> }>;
}>) {
  const { genre } = data;
  if (!genre) {
    return null;
  }
  const title = moreGenreTitle(genre.name);
  const subtitle = watchlistShareLine(data.share, genre.name);
  return (
    <Row
      id="more-genre"
      look="home"
      name="more-genre"
      subtitle={subtitle}
      subtitleGlyph={WATCHLIST_GLYPH}
      tiles="backdrop"
      title={title}
    >
      {data.items.map((show) => {
        const length = moreGenreLength(show, data.summaries?.[show.id]);
        return (
          <BackdropTile
            backdrop={show.backdropImage}
            id={show.id}
            key={show.id}
            logo={show.titleTreatmentImage}
            slug={show.slug}
            title={show.title}
          >
            <LengthFacts show={length} />
          </BackdropTile>
        );
      })}
    </Row>
  );
}
