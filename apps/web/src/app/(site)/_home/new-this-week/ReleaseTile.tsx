import type { NewRelease } from '@tvseri.es/schemas';
import Image from 'next/image';

import {
  networkGlyph,
  seasonGlyph,
  tagGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { pictureShade } from '@/components/ui/picture/pictureShade';
import { PICTURE_LAYER } from '@/components/ui/picture/pictureSurface';
import { ROW_IMAGE_SIZES } from '@/components/ui/row/rowLayout';
import TileLink from '@/components/ui/tile/TileLink';
import {
  PICTURE_ZOOM,
  PICTURE_ZOOM_GROUP,
} from '@/components/ui/tile/tileHover';
import WatchedOverlay from '@/components/ui/tile/WatchedOverlay';
import TitleArt, {
  TitleArtFoot,
  TitleArtShade,
} from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import { firstGenre } from '@/lib/home/genres';
import { releaseOut } from '@/lib/home/releaseOut';
import showPath from '@/lib/routing/showPath';
import {
  RELEASE_ART,
  RELEASE_BESIDE_POSTER,
  RELEASE_FRAME,
  RELEASE_POSTER,
} from './layout';

const FRAME = cn(PICTURE_ZOOM_GROUP, RELEASE_FRAME, 'image-rim bg-[#14181a]');
const BACKDROP = cn(titleArt(RELEASE_ART).backdrop, PICTURE_ZOOM);
const POSTER = cn(
  RELEASE_POSTER,
  'object-cover shadow-[0_8px_20px_rgb(0_0_0/0.5),0_0_0_1px_rgb(255_255_255/0.12)]',
);

/** The Watched label's place, as on a poster (`PosterArt`) */
const OVERLAY = 'absolute top-2 left-2 z-2 md:top-2.5 md:left-2.5';

/** On a picture, so a step brighter than a line on the page, as What to binge's */
const FACTS = 'w-full text-white/80';

/**
 * A series that premiered this week, whole on its picture: nothing under it.
 * Below the fold on every viewport, so its images load lazily.
 */
export default function ReleaseTile({
  release,
}: Readonly<{ release: NewRelease }>) {
  const { network, series } = release;
  const href = showPath(series.id, series.slug);
  const shade = pictureShade(series.backdropColor);
  const genre = firstGenre(series);
  const out = releaseOut(release);
  return (
    <TileLink className={FRAME} href={href}>
      <span aria-hidden="true" className={PICTURE_LAYER} style={shade}>
        {series.backdropImage ? (
          <Image
            alt=""
            className={BACKDROP}
            fill
            sizes={ROW_IMAGE_SIZES.picture}
            src={series.backdropImage}
          />
        ) : null}
        <TitleArtShade {...RELEASE_ART} />
      </span>
      <span className={OVERLAY}>
        <WatchedOverlay id={series.id} />
      </span>
      <Image
        alt=""
        className={POSTER}
        height={120}
        sizes="80px"
        src={series.posterImage}
        width={80}
      />
      <TitleArtFoot {...RELEASE_ART} as="div" inset={RELEASE_BESIDE_POSTER}>
        <TitleArt
          {...RELEASE_ART}
          src={series.titleTreatmentImage}
          title={series.title}
        />
        <MetaRow className={FACTS} fit="drop">
          <MetaItem icon={tagGlyph}>{genre}</MetaItem>
          <MetaItem icon={networkGlyph}>{network}</MetaItem>
          <MetaItem icon={seasonGlyph}>{out}</MetaItem>
        </MetaRow>
      </TitleArtFoot>
    </TileLink>
  );
}
