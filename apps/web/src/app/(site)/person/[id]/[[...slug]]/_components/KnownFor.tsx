import Image from 'next/image';
import { variantGridFilmGlyph } from '@/components/ui/icon/glyphs';
import { SectionError } from '@/components/ui/row/RowError';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import SectionHead from '@/components/ui/section/SectionHead';
import CaptionFacts from '@/components/ui/tile/caption/CaptionFacts';
import CaptionGhost from '@/components/ui/tile/caption/CaptionGhost';
import { CAPTION_STACK_GAP } from '@/components/ui/tile/caption/captionStyles';
import PosterCaption from '@/components/ui/tile/caption/PosterCaption';
import TileLink from '@/components/ui/tile/TileLink';
import { TILE_HOVER } from '@/components/ui/tile/tileHover';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import type { KnownForTile } from '@/lib/person/knownFor';
import { loadKnownFor } from '@/lib/person/loaders';
import { PERSON_SECTION, PERSON_SNAP_ROW } from './layout';

/** Desktop: five across; phones: a snap row of 128px posters */
const ROW = cn(PERSON_SNAP_ROW, 'lg:grid-cols-5 lg:gap-5');
const TILE = `group flex w-32 shrink-0 snap-start flex-col ${CAPTION_STACK_GAP} lg:w-auto lg:min-w-0`;
const POSTER =
  'image-rim relative block h-48 overflow-hidden rounded-10 bg-white/5 lg:aspect-2/3 lg:h-auto lg:shadow-tile-deep';
/** The placeholder: the row pulses once, the posters are flat (no shadow) */
const GHOST_ROW = cn(ROW, 'animate-ghost');
const POSTER_GHOST = cn(POSTER, GHOST_FILL, 'lg:shadow-none');

function TileBody({ tile }: Readonly<{ tile: KnownForTile }>) {
  const film = !tile.href;
  const image = cn('object-cover', film && 'saturate-[.75] brightness-[.85]');
  // a show is a link: the one tile hover (`tileHover`); a film is not
  const poster = cn(POSTER, !film && TILE_HOVER);
  // a film says so with its glyph; a line with nothing to say takes no row
  const glyph = film ? variantGridFilmGlyph : null;
  const lines = [
    { glyph, text: tile.line1 },
    { glyph: null, text: tile.line2 },
  ].filter((line) => line.text !== '');
  return (
    <>
      <span className={poster}>
        {tile.poster ? (
          <Image
            alt={film ? tile.title : ''}
            className={image}
            fill
            sizes="(min-width: 1024px) 160px, 128px"
            src={tile.poster}
          />
        ) : null}
      </span>
      <PosterCaption title={tile.title}>
        {lines.map((line) => (
          <CaptionFacts facts={[line]} key={line.text} />
        ))}
      </PosterCaption>
    </>
  );
}

/**
 * Known for: shows link to the
 * show page, films are shown but not clickable.
 */
export default async function KnownFor({ id }: Readonly<{ id: number }>) {
  const tiles = await loadKnownFor(id);
  if (isUnavailable(tiles)) {
    return (
      <SectionError
        inset="flush"
        placeholder={<KnownForSkeleton />}
        state="unavailable"
        title="Known for"
      />
    );
  }
  if (tiles.length === 0) {
    return null;
  }
  return (
    <section
      aria-labelledby="person-known-for"
      className={PERSON_SECTION}
      data-slot="person-known-for"
    >
      <SectionHead id="person-known-for" title="Known for" />
      <div className={ROW}>
        {tiles.map((tile) => {
          const showId = `show-${tile.id}`;
          const filmId = `film-${tile.id}`;
          return tile.href ? (
            <TileLink
              aria-label={tile.aria}
              className={TILE}
              href={tile.href}
              key={showId}
            >
              <TileBody tile={tile} />
            </TileLink>
          ) : (
            <div className={TILE} key={filmId}>
              <TileBody tile={tile} />
            </div>
          );
        })}
        <span aria-hidden="true" className="w-0 shrink-0 lg:hidden" />
      </div>
    </section>
  );
}

/** The same space while Known for loads */
export function KnownForSkeleton() {
  return (
    <section
      aria-hidden="true"
      className={PERSON_SECTION}
      data-placeholder="person-known-for"
    >
      <SectionHead id="person-known-for-loading" title="Known for" />
      <div className={GHOST_ROW}>
        {[0, 1, 2, 3, 4].map((key) => (
          <div className={TILE} key={key}>
            <span className={POSTER_GHOST} />
            <CaptionGhost fill={GHOST_FILL} lines={2} />
          </div>
        ))}
      </div>
    </section>
  );
}
