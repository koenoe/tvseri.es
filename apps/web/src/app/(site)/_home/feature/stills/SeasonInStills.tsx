import type { Feature } from '@tvseri.es/schemas';
import Link from 'next/link';

import ButtonLink from '@/components/ui/button/ButtonLink';
import {
  arrowRightGlyph,
  variantFilmStripGlyph,
} from '@/components/ui/icon/glyphs';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import MomentLabel from '@/components/ui/title/MomentLabel';
import { FEATURE_TITLE, openLabel } from '@/lib/home/homeCopy';
import {
  seasonFacts,
  seasonInStills,
  seasonStills,
} from '@/lib/home/stillsCopy';
import showPath from '@/lib/routing/showPath';
import { MomentFrame } from '../Moment';
import {
  STILLS_CARD,
  STILLS_CONTENT,
  STILLS_FACTS_DOT,
  STILLS_FACTS_LINE,
  STILLS_GRID,
  STILLS_HEADLINE,
  STILLS_HEADLINE_FACTS,
  STILLS_HEADLINE_LINK,
  STILLS_LABEL,
  STILLS_OPEN,
  stillsGridStyles,
} from './layout';
import SeasonPicture from './SeasonPicture';
import StillTile from './StillTile';

type Stills = Extract<Feature, Readonly<{ kind: 'stills' }>>;

const FACTS = `${STILLS_HEADLINE_FACTS} ${STILLS_FACTS_LINE}`;

/**
 * The API only sends a season that passes the quality rule (6 stills ≥ 1280×720
 * at 16:9, voted; up to 12, laid out by `stillsLayout.ts`), so there is no
 * fallback here.
 */
export default function SeasonInStills({
  feature,
}: Readonly<{ feature: Stills }>) {
  const { season, series } = feature;
  const base = showPath(series.id, series.slug);
  const seasonHref = `${base}?season=${season.seasonNumber}`;
  const facts = seasonFacts(season);
  const open = openLabel(series.title);
  const stills = seasonStills({
    seasonNumber: season.seasonNumber,
    seriesTitle: series.title,
    stills: feature.stills,
  });
  const grid = stillsGridStyles(stills.length);
  const tiles = stills.map((still, index) => ({
    href: `${seasonHref}&episode=${still.episodeNumber}`,
    label: still.label,
    number: still.episodeNumber,
    src: still.image,
    style: grid.tiles[index],
  }));
  return (
    <MomentFrame name="feature">
      <section aria-label={FEATURE_TITLE.stills} className={PAGE_COLUMN}>
        <div className={STILLS_CARD}>
          <MomentLabel
            className={STILLS_LABEL}
            glyph={variantFilmStripGlyph}
            title={FEATURE_TITLE.stills}
          />
          <h3 className={STILLS_HEADLINE}>
            <Link className={STILLS_HEADLINE_LINK} href={base}>
              {series.title}
            </Link>
            , {seasonInStills(season.seasonNumber)}{' '}
            {facts ? (
              <em className={FACTS}>
                <span className={STILLS_FACTS_DOT}>· </span>
                {facts}
              </em>
            ) : null}
          </h3>
          <ButtonLink
            className={STILLS_OPEN}
            href={base}
            icon={arrowRightGlyph}
          >
            {open}
          </ButtonLink>
          <div className={STILLS_CONTENT}>
            <SeasonPicture href={seasonHref} season={season} series={series} />
            <div className={STILLS_GRID} style={grid.grid}>
              {tiles.map((tile) => (
                <StillTile key={tile.number} {...tile} />
              ))}
            </div>
          </div>
        </div>
      </section>
    </MomentFrame>
  );
}
