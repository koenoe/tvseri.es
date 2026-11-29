'use client';

import { type ReactNode, useCallback, useState } from 'react';

import useWarmSet from '../useWarmSet';
import MapPins from './MapPins';
import PlaceDetail from './PlaceDetail';
import type { MapPlace } from './types';

/**
 * Which place is picked and which of its shows is up. A pin picks its place
 * (first show); a dot on the tile picks one of the place's shows. Images
 * and logos mount when their pin or dot is hovered or focused, so a pick
 * shows ones that are already loading.
 */
export default function WhereSetExplorer({
  images,
  map,
  metas,
  places,
  start,
  titles,
}: Readonly<{
  images: ReadonlyArray<ReactNode>;
  map: ReactNode;
  metas: ReadonlyArray<ReactNode>;
  places: ReadonlyArray<MapPlace>;
  start: number;
  /** each show's logo or written title, by the same index as `images` */
  titles: ReadonlyArray<ReactNode>;
}>) {
  const [current, setCurrent] = useState({ place: start, step: 0 });
  const [warm, addWarm] = useWarmSet([places[start]?.shows[0]?.image ?? 0]);
  // stable, so a pick re-renders only the two pins whose state changed
  const pick = useCallback(
    (index: number) => {
      const image = places[index]?.shows[0]?.image;
      if (image !== undefined) {
        addWarm(image);
      }
      setCurrent({ place: index, step: 0 });
    },
    [addWarm, places],
  );
  const place = places[current.place] ?? places[0];
  if (!place) {
    return null;
  }

  const warmStep = (step: number) => {
    const image = place.shows[step]?.image;
    if (image !== undefined) {
      addWarm(image);
    }
  };
  const select = (step: number) => {
    warmStep(step);
    setCurrent({ place: current.place, step });
  };

  return (
    <>
      <MapPins
        current={current.place}
        map={map}
        onPick={pick}
        onWarm={addWarm}
        places={places}
      />
      <PlaceDetail
        images={images}
        metas={metas}
        onSelect={select}
        onWarm={warmStep}
        place={place}
        step={current.step}
        titles={titles}
        warm={warm}
      />
    </>
  );
}
