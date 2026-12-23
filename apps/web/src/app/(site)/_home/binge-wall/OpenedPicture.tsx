import type { BingePick, BingeWallKey } from '@tvseri.es/schemas';
import { usePresence, usePresenceData } from 'motion/react';
import Image from 'next/image';
import { type KeyboardEvent, useLayoutEffect, useRef } from 'react';

import CircleButton from '@/components/ui/button/CircleButton';
import {
  clockGlyph,
  closeGlyph,
  seasonGlyph,
  tagGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { pictureShade } from '@/components/ui/picture/pictureShade';
import TileLink from '@/components/ui/tile/TileLink';
import TitleArt, {
  TitleArtFoot,
  TitleArtShade,
} from '@/components/ui/title/TitleArt';
import { coversLabel, pickLength } from '@/lib/home/bingeWall/words';
import { firstGenre } from '@/lib/home/genres';
import { openLabel } from '@/lib/home/homeCopy';
import showPath from '@/lib/routing/showPath';

import { OPENED, OPENED_CLOSE, OPENED_FLOOR, OPENED_PICTURE } from './layout';
import NightsPanel from './NightsPanel';
import { closeTo, type OpenedParts, openFrom } from './openMotion';

const FEATURE = { size: 'opened', variant: 'feature' } as const;

/** As wide as the picture is drawn: its part of the wall, 16:9 (`.picture`) */
const SIZES =
  '(min-width: 1280px) 1216px, (min-width: 56rem) 100vw, (min-width: 40rem) 1000px, 640px';

export type Opened = Readonly<{
  pick: BingePick;
  /** What the tile already shows, under the larger file while it loads */
  still: string | undefined;
  tile: HTMLElement;
  /** Counts the openings, so the same tile pressed again opens anew */
  turn: number;
  wall: BingeWallKey;
}>;

/**
 * A picture opened from its tile over the whole wall: the title, what the
 * hours cover, and when you would be done. The whole of it opens the series;
 * Close and the panel's own controls lie over that link. On the way out
 * (`AnimatePresence`, its `custom`: whether it goes back to its tile) it is
 * out of reach at once.
 */
export default function OpenedPicture({
  onClose,
  opened: { pick, still, tile, wall },
  today,
}: Readonly<{ onClose: () => void; opened: Opened; today: string }>) {
  const { covers, minutes, series } = pick;
  const [present, leave] = usePresence();
  const toTile: boolean = usePresenceData() ?? true;
  const frame = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLSpanElement>(null);
  const shade = useRef<HTMLSpanElement>(null);
  const opening = useRef<ReadonlyArray<Animation>>([]);

  const parts = (): OpenedParts | null =>
    frame.current && picture.current && shade.current
      ? {
          frame: frame.current,
          picture: picture.current,
          shade: shade.current,
          words: [
            ...frame.current.querySelectorAll<HTMLElement>(
              '[data-opened-words]',
            ),
          ],
        }
      : null;

  // Before the first paint: the picture starts where its tile is, and moves
  // out of the tree when the way back is done. Layout effects, as both read
  // boxes that only exist once it is in the page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per opening
  useLayoutEffect(() => {
    const drawn = parts();
    if (drawn) {
      opening.current = openFrom(drawn, tile);
      drawn.frame
        .querySelector<HTMLElement>('button')
        ?.focus({ preventScroll: true });
    }
    return () => {
      for (const animation of opening.current) {
        animation.cancel();
      }
    };
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: once per closing
  useLayoutEffect(() => {
    if (present) {
      return;
    }
    const drawn = parts();
    if (drawn) {
      closeTo(drawn, tile, opening.current, toTile, leave);
    } else {
      leave();
    }
  }, [present]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
    }
  };
  const colours = pictureShade(series.backdropColor);
  const placeholder = still
    ? { backgroundImage: `url("${still}")` }
    : undefined;
  const href = showPath(series.id, series.slug);
  const open = openLabel(series.title);
  return (
    <div
      aria-label={series.title}
      className={OPENED}
      inert={!present}
      onKeyDown={onKeyDown}
      ref={frame}
      role="group"
      style={colours}
    >
      <span
        aria-hidden="true"
        className={OPENED_PICTURE}
        ref={picture}
        style={placeholder}
      >
        <Image
          alt=""
          className="object-cover"
          fill
          loading="eager"
          sizes={SIZES}
          src={series.backdropImage}
        />
      </span>
      <span aria-hidden="true" className="absolute inset-0" ref={shade}>
        <span className={OPENED_FLOOR} />
        <TitleArtShade {...FEATURE} />
      </span>
      <CircleButton
        className={OPENED_CLOSE}
        data-opened-words=""
        icon={closeGlyph}
        label="Close"
        onClick={onClose}
        size={44}
        tone="glass"
      />
      <TileLink
        aria-label={open}
        backdrop={series.backdropImage}
        className="absolute inset-0 z-1 rounded-10 focus-visible:-outline-offset-2"
        href={href}
        prefetchOn="intent"
      />
      <TitleArtFoot {...FEATURE} as="div" passThrough>
        <div
          className="flex w-full flex-col items-center gap-3 sm:items-start"
          data-opened-words=""
        >
          <TitleArt
            {...FEATURE}
            src={series.titleTreatmentImage}
            title={series.title}
          />
          <MetaRow
            className="w-full justify-center text-white/80 sm:justify-start"
            fit="drop"
          >
            <MetaItem icon={clockGlyph}>{pickLength(minutes)}</MetaItem>
            <MetaItem icon={seasonGlyph}>{coversLabel(covers)}</MetaItem>
            <MetaItem icon={tagGlyph}>{firstGenre(series)}</MetaItem>
          </MetaRow>
        </div>
        <NightsPanel pick={pick} today={today} wall={wall} />
      </TitleArtFoot>
    </div>
  );
}
