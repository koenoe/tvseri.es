import type { WherePlace } from '@tvseri.es/schemas';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { pictureShade } from '@/components/ui/picture/pictureShade';
import TitleArt, { TitleArtShade } from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import showPath from '@/lib/routing/showPath';

import { MomentFrame } from '../../feature/Moment';
import ShowMeta from '../../feature/ShowMeta';
import { PAGE_COLUMN } from '../../frame';
import { TOY_TITLE } from '../../homeCopy';
import DottedMap from './DottedMap';
import { labelSides, MAP_PX, roomyPins } from './labelSide';
import { WHERE_CARD } from './layout';
import type { MapPlace } from './types';
import WhereSetExplorer from './WhereSetExplorer';
import { MAP_HEIGHT, MAP_WIDTH, projectToMap } from './worldMap';

/** One Where are they set? per page: its hidden heading names the section */

const { backdrop: CARD_BACKDROP } = titleArt({ variant: 'card' });

/** One show's picture layer: its backdrop under its own shade, in its colour */
const SHOW_PICTURE = 'absolute inset-0';

/**
 * Where are they set?: the dotted world
 * map with a white pin per place, and the place's show on the right (one
 * tile, below the map until lg; the Card variant, `TitleArt`). The map and every show's image, title (its
 * logo when it has one) and facts are rendered here; the explorer island
 * only picks the pin and, with the tile's dots, the show. The block starts
 * with the card: its title is a
 * visually hidden heading, for headings navigation and the region's name.
 */
export default function WhereSet({
  featured,
  places,
}: Readonly<{ featured: string; places: ReadonlyArray<WherePlace> }>) {
  const images: ReactNode[] = [];
  const metas: ReactNode[] = [];
  const titles: ReactNode[] = [];
  const mapPlaces: Omit<MapPlace, 'label' | 'roomy'>[] = [];
  const points: { name: string; point: { x: number; y: number } }[] = [];

  for (const place of places) {
    const point = projectToMap(place.lat, place.lng);
    if (!point) {
      continue;
    }
    points.push({ name: place.name, point });
    const shows = [place.series, ...place.others].map((series) => {
      const showId = `${place.slug}-${series.id}`;
      // each show brings its shade, in its colour: they cross-fade together
      images.push(
        <span
          className={SHOW_PICTURE}
          key={showId}
          style={pictureShade(series.backdropColor)}
        >
          {series.backdropImage ? (
            <Image
              alt=""
              className={CARD_BACKDROP}
              fill
              sizes="(min-width: 1024px) 460px, 100vw"
              src={series.backdropImage}
            />
          ) : null}
          <TitleArtShade variant="card" />
        </span>,
      );
      metas.push(<ShowMeta fit="drop" key={showId} series={series} />);
      titles.push(
        <TitleArt
          key={showId}
          src={series.titleTreatmentImage}
          title={series.title}
          variant="card"
        />,
      );
      return {
        href: showPath(series.id, series.slug),
        image: images.length - 1,
        title: series.title,
      };
    });
    mapPlaces.push({
      left: `${(point.x / MAP_WIDTH) * 100}%`,
      name: place.name,
      shows,
      slug: place.slug,
      top: `${(point.y / MAP_HEIGHT) * 100}%`,
    });
  }

  if (mapPlaces.length === 0) {
    return null;
  }
  const phone = labelSides(points, MAP_WIDTH, MAP_HEIGHT, MAP_PX.phone);
  const wide = labelSides(points, MAP_WIDTH, MAP_HEIGHT, MAP_PX.wide);
  const pinPoints = points.map(({ point }) => point);
  const roomyPhone = roomyPins(pinPoints, MAP_WIDTH, MAP_PX.phone);
  const roomyWide = roomyPins(pinPoints, MAP_WIDTH, MAP_PX.wide);
  const pinned: MapPlace[] = mapPlaces.map((place, index) => ({
    ...place,
    label: {
      phone: phone[index] ?? 'right-up',
      wide: wide[index] ?? 'right-up',
    },
    roomy: {
      phone: roomyPhone[index] ?? false,
      wide: roomyWide[index] ?? false,
    },
  }));
  const start = Math.max(
    0,
    mapPlaces.findIndex((place) => place.slug === featured),
  );

  return (
    <MomentFrame name="toy">
      <div className={PAGE_COLUMN}>
        <h2 className="sr-only">{TOY_TITLE['where-set']}</h2>
        {/* named by its text, not an id: signed in, Home holds the row twice */}
        <section aria-label={TOY_TITLE['where-set']} className={WHERE_CARD}>
          <WhereSetExplorer
            images={images}
            map={<DottedMap />}
            metas={metas}
            places={pinned}
            start={start}
            titles={titles}
          />
        </section>
      </div>
    </MomentFrame>
  );
}
