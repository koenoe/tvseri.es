import { ruleGlyph } from '@/components/ui/icon/glyphs';
import GuardedSection from '@/components/ui/row/GuardedSection';
import Row from '@/components/ui/row/Row';
import RowError from '@/components/ui/row/RowError';
import RowSkeleton from '@/components/ui/row/RowSkeleton';
import RankedTile from '@/components/ui/tile/RankedTile';
import WatchedOverlay from '@/components/ui/tile/WatchedOverlay';
import { isUnavailable } from '@/lib/cache/unavailable';
import { getAllTimeFavourites } from '@/lib/discover/hub/rows';
import { DISCOVER_SECTIONS } from '@/lib/discover/hubCopy';

const ID = DISCOVER_SECTIONS.allTimeFavourites.id;
const HEADING = {
  description: DISCOVER_SECTIONS.allTimeFavourites.description,
  descriptionGlyph: ruleGlyph,
  title: DISCOVER_SECTIONS.allTimeFavourites.title,
} as const;

async function RankedRow() {
  const shows = await getAllTimeFavourites();
  if (isUnavailable(shows)) {
    return (
      <RowError
        id={ID}
        look="hubRanked"
        state="unavailable"
        tiles="ranked"
        {...HEADING}
      />
    );
  }
  // under three posters the row steps aside (`rankedShows`)
  if (shows.length === 0) {
    return null;
  }
  return (
    <Row id={ID} look="hubRanked" name={ID} tiles="ranked" {...HEADING}>
      {shows.map((show) => (
        <RankedTile
          id={show.id}
          key={show.id}
          overlay={<WatchedOverlay id={show.id} />}
          poster={show.poster}
          rank={show.rank}
          slug={show.slug}
          title={show.title}
        />
      ))}
    </Row>
  );
}

/**
 * The site's curated MDBList list as the page's one numbered row (a numbered
 * top 10, at 20 here). Below the fold, so every poster loads lazily.
 */
export default function AllTimeFavourites() {
  const skeleton = (
    <RowSkeleton
      id={ID}
      look="hubRanked"
      name={ID}
      tiles="ranked"
      {...HEADING}
    />
  );
  return (
    <GuardedSection
      fallback={skeleton}
      id={ID}
      look="hubRanked"
      tiles="ranked"
      {...HEADING}
    >
      <RankedRow />
    </GuardedSection>
  );
}
