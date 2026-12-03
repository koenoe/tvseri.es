import type { NewRelease } from '@tvseri.es/schemas';
import { premiereLabel } from '@/components/ticket/ticketText';
import { calendarGlyph, tagGlyph } from '@/components/ui/icon/glyphs';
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
import { formatAirDayMonth } from '@/lib/format/airDate';
import showPath from '@/lib/routing/showPath';

import { firstGenre } from '../genres';
import { LEAD_COLUMN, LEAD_HEIGHT, LEAD_SIZES } from './layout';

const FRAME = cn(BACKDROP_FRAME, LEAD_HEIGHT);

/** The Watched label's place, as on a poster (`PosterArt`) */
const OVERLAY = 'absolute top-2 left-2 z-2 md:top-2.5 md:left-2.5';

/**
 * What the lead says under it: its genre, and what premiered when in the
 * premiere tickets' words and pink ("Series premiere · Dec 1", "Season 3
 * premiere · Dec 1"); no rank, as the Spotlight above ranks what trends
 */
function LeadMeta({ release }: Readonly<{ release: NewRelease }>) {
  const label = premiereLabel(
    release.kind === 'new-series' ? null : release.seasonNumber,
  );
  const premiere = `${label} · ${formatAirDayMonth(release.date)}`;
  return (
    <MetaRow fit="drop">
      <MetaItem icon={tagGlyph} shrink>
        {firstGenre(release.series)}
      </MetaItem>
      {/* the premiere tickets' light pink: text-pink is 4.27:1 on Home's
          ground, under AA for a caption; pink-light is 5.27:1 */}
      <MetaItem className="text-pink-light" icon={calendarGlyph}>
        {premiere}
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
      <TileLink className={FRAME} href={href}>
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
