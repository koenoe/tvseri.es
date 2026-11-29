import type { NewRelease } from '@tvseri.es/schemas';
import {
  calendarGlyph,
  seasonGlyph,
  tagGlyph,
  trendingGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import {
  BACKDROP_FRAME,
  BackdropImage,
} from '@/components/ui/tile/BackdropTile';
import TileLink from '@/components/ui/tile/TileLink';
import WatchedOverlay from '@/components/ui/tile/WatchedOverlay';
import TitleArt, { TitleArtFoot } from '@/components/ui/title/TitleArt';
import cn from '@/lib/cn';
import showPath from '@/lib/routing/showPath';

import { firstGenre } from '../genres';
import { LEAD_COLUMN, LEAD_HEIGHT, LEAD_SIZES } from './layout';

const FRAME = cn(BACKDROP_FRAME, LEAD_HEIGHT);

/** The Watched label's place, as on a poster (`PosterArt`) */
const OVERLAY = 'absolute top-2 left-2 z-2 md:top-2.5 md:left-2.5';

/**
 * What the lead says under it: its genre, the year a new series started or
 * the season a returning one is on (the first season's year would read as
 * old in a row of new things), and its place among the week's premieres.
 */
function LeadMeta({ release }: Readonly<{ release: NewRelease }>) {
  const when =
    release.kind === 'new-season' ? (
      <MetaItem icon={seasonGlyph}>{`Season ${release.seasonNumber}`}</MetaItem>
    ) : (
      <MetaItem icon={calendarGlyph}>{release.date.slice(0, 4)}</MetaItem>
    );
  return (
    <MetaRow fit="drop">
      <MetaItem icon={tagGlyph} shrink>
        {firstGenre(release.series)}
      </MetaItem>
      {when}
      <MetaItem icon={trendingGlyph} tone="highlight">
        {`#${release.rank} this week`}
      </MetaItem>
    </MetaRow>
  );
}

/**
 * New this week's first tile: the show's backdrop, as tall as the posters
 * beside it, with its logo (or its title) bottom left: the Tile variant at
 * size L (`TitleArt`), and the meta line under it. Built from the backdrop tile's
 * own frame and image (`BackdropTile`), so it hovers and focuses as one.
 * Below the fold on every viewport: its images load lazily.
 */
export default function LeadTile({
  release,
}: Readonly<{ release: NewRelease }>) {
  const { series } = release;
  const href = showPath(series.id, series.slug);
  const logo = series.titleTreatmentImage || undefined;
  return (
    <div className={LEAD_COLUMN}>
      <TileLink className={FRAME} data-hairline href={href}>
        <BackdropImage backdrop={series.backdropImage} sizes={LEAD_SIZES} />
        <span className={OVERLAY}>
          <WatchedOverlay id={series.id} />
        </span>
        <TitleArtFoot size="l" variant="tile">
          <TitleArt size="l" src={logo} title={series.title} variant="tile" />
        </TitleArtFoot>
      </TileLink>
      <LeadMeta release={release} />
    </div>
  );
}
