'use client';

import type { AppWelcomeState, AppWelcomeTile } from '@tvseri.es/schemas';
import Image from 'next/image';
import { memo } from 'react';

import { HIT_ALL } from '@/components/ui/button/hitArea';
import {
  calendarGlyph,
  checkGlyph,
  seasonGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import MarkSwap from '@/components/ui/icon/MarkSwap';
import { ArtPlaceholder } from '@/components/ui/tile/PosterArt';
import {
  SEEN_DISC,
  SEEN_IMAGE,
  SEEN_MARK,
} from '@/components/ui/tile/seenMark';
import cn from '@/lib/cn';
import useIntentSeed from '@/lib/marking/useIntentSeed';
import useHoverIntent from '@/lib/navigation/useHoverIntent';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import type { WelcomeStanding, WelcomeTileWords } from '@/lib/welcome/standing';

import { usePreloadCard } from '../../_lib/TilesContext';

const TILE_SIZES =
  '(min-width: 1024px) 168px, (min-width: 768px) 22vw, (min-width: 640px) 30vw, 45vw';
// 32px drawn, 44px to the pointer; 8px in from the frame, so the reach stays inside it
const LAYERS_BUTTON = `${HIT_ALL[6]} absolute top-2 right-2 z-10 flex size-8 cursor-pointer select-none items-center justify-center rounded-full bg-ground-deep/75 text-white/80 backdrop-blur-md transition-[background-color,color,scale] duration-150 ease-out hover:bg-ground-deep/90 hover:text-white active:scale-96`;
const PREMIERE_BADGE =
  'absolute top-2 left-2 z-10 inline-flex h-[22px] max-w-[calc(100%-16px)] items-center gap-1 rounded-full bg-ink/60 px-2 text-caption font-medium text-white backdrop-blur-md shadow-[inset_0_0.5px_0.5px_0_rgb(255_255_255/0.06)]';

type Props = Readonly<{
  eager?: boolean;
  mode: 'watched' | 'watching';
  onOpen: (tile: AppWelcomeTile) => void;
  onPreloadCard?: () => void;
  onTap: (tile: AppWelcomeTile, standing: WelcomeStanding) => void;
  /** Ticked (✓, counted on this step), held for the other step, or unpicked (`welcomeStanding`) */
  standing: WelcomeStanding;
  state: AppWelcomeState;
  tile: AppWelcomeTile;
  /** Which words it shows (`welcomeTileWords`); null unpicked */
  words: WelcomeTileWords | null;
}>;

/** A picked series' words: "Up to S02E05", "Watching · Up to S02E05", "Up to S2 · Watching" */
const WORDS = {
  countsOnWatching: WELCOME_COPY.watched.countsOnWatching,
  label: '{label}',
  onWatched: WELCOME_COPY.watching.onWatched,
  onWatching: WELCOME_COPY.watched.onWatching,
} as const satisfies Record<WelcomeTileWords, string>;

/**
 * One poster tile in the Watching or Watched grid. Intent (a pointer resting
 * on it, or keyboard focus: `useHoverIntent`) seeds the series and preloads
 * its focus card so tapping feels instant; a pointer crossing the grid asks
 * for nothing, and a tap reads what it needs itself. Any picked poster dims
 * with its words; only one counted on this step gets the ✓.
 */
const WelcomeTile = memo(function WelcomeTile({
  eager = false,
  mode,
  onOpen,
  onPreloadCard,
  onTap,
  standing,
  state,
  tile,
  words,
}: Props) {
  const preloadCard = usePreloadCard();
  const { intent } = useIntentSeed(tile.seriesId);
  const preload = useHoverIntent({
    onIntent: () => {
      intent();
      onPreloadCard?.();
      void preloadCard(tile.seriesId);
    },
    resetKey: tile.seriesId,
  });
  const answered = standing !== 'unpicked';
  const ticked = standing === 'ticked';
  const held = standing === 'held';
  const answerLabel =
    words && state ? fill(WORDS[words], { label: state.label }) : '';
  const imageClass = cn(
    'rounded-[inherit] object-cover transition-[filter,scale] duration-150 ease-out group-hover:scale-[1.02]',
    answered && SEEN_IMAGE,
  );
  const loading = eager ? 'eager' : 'lazy';
  const tileAria = answered ? `${tile.title}, ${answerLabel}` : tile.title;
  const layersAria = fill(WELCOME_COPY.watched.seasons, { title: tile.title });
  const showSeasons = mode === 'watched' && !held && !tile.premiere;
  const overlayClass = cn(
    SEEN_MARK,
    'transition-opacity duration-150 ease-out',
    answered ? 'opacity-100' : 'opacity-0',
  );
  const handleTap = () => onTap(tile, standing);
  const handleLayers = () => onOpen(tile);

  return (
    <div
      className="group relative flex flex-col gap-2"
      data-slot="welcome-tile"
      data-welcome-tile={tile.seriesId}
    >
      {/* The poster clips itself, not the frame: the frame would clip its focus ring */}
      <div className="relative aspect-2/3 rounded-12 bg-white/6">
        <button
          aria-label={tileAria}
          className="image-rim relative block size-full cursor-pointer select-none overflow-hidden rounded-[inherit] text-left transition-transform duration-150 ease-out active:scale-96"
          onClick={handleTap}
          {...preload}
          type="button"
        >
          {tile.poster ? (
            <Image
              alt=""
              className={imageClass}
              fill
              loading={loading}
              sizes={TILE_SIZES}
              src={tile.poster}
            />
          ) : (
            <ArtPlaceholder title={tile.title} />
          )}
          {!answered && tile.premiere ? (
            <span className={PREMIERE_BADGE}>
              <Icon className="shrink-0" glyph={calendarGlyph} size={11} />
              <span className="truncate">{tile.premiere}</span>
            </span>
          ) : null}
          <span aria-hidden={!answered} className={overlayClass}>
            <MarkSwap swapKey={ticked ? 'on' : 'off'}>
              {ticked ? (
                <span className={SEEN_DISC} data-welcome-check="">
                  <Icon glyph={checkGlyph} size={13} />
                </span>
              ) : null}
            </MarkSwap>
            {answered ? (
              <span
                className="max-w-[90%] truncate px-2 text-center text-white"
                title={answerLabel}
              >
                {answerLabel}
              </span>
            ) : null}
          </span>
        </button>
        {showSeasons ? (
          <button
            aria-label={layersAria}
            className={LAYERS_BUTTON}
            onClick={handleLayers}
            {...preload}
            type="button"
          >
            <Icon glyph={seasonGlyph} size={14} />
          </button>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-tile-title text-white">
          {tile.title}
        </span>
        {tile.subline ? (
          <span className="truncate text-meta text-white/60">
            {tile.subline}
          </span>
        ) : null}
      </div>
    </div>
  );
});

WelcomeTile.displayName = 'WelcomeTile';
export default WelcomeTile;
