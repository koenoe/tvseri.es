import type { Feature } from '@tvseri.es/schemas';
import Image from 'next/image';
import Link from 'next/link';

import { pictureShade } from '@/components/ui/picture/pictureShade';
import { PICTURE_LAYER } from '@/components/ui/picture/pictureSurface';
import {
  PICTURE_ZOOM,
  PICTURE_ZOOM_GROUP,
} from '@/components/ui/tile/tileHover';
import TitleArt, {
  TitleArtFoot,
  TitleArtShade,
} from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import ShowMeta from '../ShowMeta';
import {
  STILLS_BESIDE_POSTER,
  STILLS_PICTURE,
  STILLS_PICTURE_FACTS,
  STILLS_POSTER,
} from './layout';

type Stills = Extract<Feature, Readonly<{ kind: 'stills' }>>;

const POSTER = cn(
  STILLS_POSTER,
  'object-cover shadow-[0_8px_20px_rgb(0_0_0/0.5),0_0_0_1px_rgb(255_255_255/0.12)]',
);
const PICTURE = cn(PICTURE_ZOOM_GROUP, STILLS_PICTURE);
/** The Card variant's crop of the backdrop: it zooms on hover like the stills beside it */
const BACKDROP = cn(titleArt({ variant: 'card' }).backdrop, PICTURE_ZOOM);

/**
 * The season picture (the Card variant, `TitleArt`): the series' backdrop,
 * the season's poster on its bottom left, then the series' logo (or title)
 * and its facts (years, seasons, genre; the season's own facts are in the
 * headline). It opens the season; its backdrop zooms on hover like the
 * stills beside it.
 */
export default function SeasonPicture({
  href,
  season,
  series,
}: Readonly<{
  href: string;
  season: Stills['season'];
  series: Stills['series'];
}>) {
  const label = `${series.title}, season ${season.seasonNumber}`;
  // without a poster the logo and facts take its corner
  const beside = season.posterImage ? STILLS_BESIDE_POSTER : undefined;
  const shade = pictureShade(series.backdropColor);
  return (
    <Link aria-label={label} className={PICTURE} href={href}>
      <span aria-hidden="true" className={PICTURE_LAYER} style={shade}>
        {series.backdropImage ? (
          <Image
            alt=""
            className={BACKDROP}
            fill
            sizes="(min-width: 1024px) 560px, 100vw"
            src={series.backdropImage}
          />
        ) : null}
        <TitleArtShade variant="card" />
      </span>
      {season.posterImage ? (
        <Image
          alt=""
          className={POSTER}
          height={132}
          sizes="88px"
          src={season.posterImage}
          width={88}
        />
      ) : null}
      <TitleArtFoot inset={beside} variant="card">
        <TitleArt
          src={series.titleTreatmentImage}
          title={series.title}
          variant="card"
        />
        <ShowMeta className={STILLS_PICTURE_FACTS} series={series} />
      </TitleArtFoot>
    </Link>
  );
}
