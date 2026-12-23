'use client';

import type { BingePick } from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import { type CSSProperties, useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import cn from '@/lib/cn';
import type { PlacedWall } from '@/lib/home/bingeWall/places';
import {
  wallHeading,
  wallName,
  wallShortName,
} from '@/lib/home/bingeWall/words';
import { HOME_TITLE } from '@/lib/home/homeCopy';
import { useBrowserCountry } from '@/lib/region/browserCountry';
import { useLocalDay } from '@/lib/viewer/useLocalDay';

import {
  NEST_NAME,
  nestClass,
  WALL,
  WALL_COVERED,
  WALL_SECTION,
  WALL_TITLE,
} from './layout';
import OpenedPicture, { type Opened } from './OpenedPicture';
import useWallPinch from './useWallPinch';
import useWallZoom, { WALL_Z } from './useWallZoom';
import WallLayer from './WallLayer';
import WallSlider from './WallSlider';

/**
 * What to binge: a wall you scale by time. A picture is as big as the time it
 * takes, and a shorter wall lies in the corner of a longer one, so the slider
 * (or a pinch) goes from tonight to this season as one picture zooming out. A
 * press on a picture opens it over the wall (`OpenedPicture`).
 *
 * The walls are placed on the server (`placeWalls`) and drawn by CSS
 * (`wall.module.css`): the HTML is the wall as it stands. The longest walls'
 * pictures load once the slider is reached for.
 */
export default function BingeWall({
  day,
  nests,
  placed,
  start,
}: Readonly<{
  /** The page's day, for the names (`YYYY-MM-DD`) */
  day: string;
  nests: CSSProperties;
  placed: ReadonlyArray<PlacedWall>;
  /** The wall it opens on */
  start: number;
}>) {
  const last = placed.length - 1;
  const zoom = useWallZoom(start, last);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [toTile, setToTile] = useState(true);
  const [warm, setWarm] = useState(false);
  const turn = useRef(0);
  const country = useBrowserCountry();
  // known by the time a picture can be pressed; the page's until then
  const today = useLocalDay() ?? day;
  const { level } = zoom;
  const inView = placed[level]?.wall;

  const warmUp = () => setWarm(true);
  /** The wall moves: an opened picture goes where it stands */
  const leave = () => {
    setToTile(false);
    setOpened(null);
  };
  const close = () => {
    // the tile takes focus back, once it can
    flushSync(() => {
      setToTile(true);
      setOpened(null);
    });
    opened?.tile.focus({ preventScroll: true });
  };
  const key = inView?.key;
  const open = useCallback(
    (pick: BingePick, tile: HTMLElement) => {
      if (key) {
        turn.current += 1;
        const still = tile.querySelector('img')?.currentSrc || undefined;
        setOpened({ pick, still, tile, turn: turn.current, wall: key });
      }
    },
    [key],
  );
  const pinch = useWallPinch(zoom, leave, warmUp);

  if (!inView) {
    return null;
  }
  const when = { country, day };
  const names = placed.map(({ wall }) => ({
    long: wallName(wall.key, when),
    short: wallShortName(wall.key, when),
  }));
  const heading = wallHeading(inView.key, when);
  const style = {
    ...nests,
    [WALL_Z]: start,
    '--last': last,
  } as CSSProperties;
  const title = HOME_TITLE['binge-wall'];
  const covered = opened !== null;
  return (
    <section
      aria-label={title}
      className={WALL_SECTION}
      data-slot="binge-wall"
      onTransitionEnd={zoom.onTransitionEnd}
      ref={zoom.ref}
      style={style}
    >
      <h2 aria-live="polite" className={WALL_TITLE}>
        {heading}
      </h2>
      <WallSlider
        last={last}
        names={names}
        onMove={leave}
        onWarm={warmUp}
        zoom={zoom}
      />
      <div className={WALL} ref={zoom.wallRef} {...pinch}>
        {placed.map((wall, index) => {
          const { key } = wall.wall;
          const drawn = index <= zoom.reach;
          const away = index !== level || covered;
          return warm || index <= start ? (
            <WallLayer
              covered={covered}
              drawn={drawn}
              inert={away}
              key={key}
              label={names[index]?.long ?? ''}
              level={index}
              onOpen={open}
              placed={wall}
              walls={placed.length}
            />
          ) : null;
        })}
        {placed.slice(1).map(({ wall }, index) => {
          const longer = index + 1;
          const away = longer !== level || covered;
          const corner = cn(nestClass(longer), covered && WALL_COVERED);
          const zoomIn = () => zoom.glideTo(index);
          return (
            <button
              className={corner}
              inert={away}
              key={wall.key}
              onClick={zoomIn}
              type="button"
            >
              <span className={NEST_NAME}>{names[index]?.long}</span>
            </button>
          );
        })}
        <AnimatePresence custom={toTile}>
          {opened ? (
            <OpenedPicture
              key={opened.turn}
              onClose={close}
              opened={opened}
              today={today}
            />
          ) : null}
        </AnimatePresence>
      </div>
    </section>
  );
}
