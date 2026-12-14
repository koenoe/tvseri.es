'use client';

import type { AppWelcomeState, AppWelcomeTile } from '@tvseri.es/schemas';
import Image from 'next/image';
import { memo } from 'react';

import { HIT_ALL } from '@/components/ui/button/hitArea';
import {
  calendarGlyph,
  checkGlyph,
  eyeGlyph,
  seasonGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import MarkSwap from '@/components/ui/icon/MarkSwap';
import { ArtPlaceholder } from '@/components/ui/tile/PosterArt';
import {
  EYE_MARK,
  SEEN_DISC,
  SEEN_IMAGE,
  SEEN_MARK,
} from '@/components/ui/tile/seenMark';
import cn from '@/lib/cn';
import useIntentSeed from '@/lib/marking/useIntentSeed';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import { isWatchingState } from '../../_lib/TilesContext';
import { preloadSeriesCard } from '../../_lib/useSeriesCard';

const TILE_SIZES =
  '(min-width: 1024px) 168px, (min-width: 768px) 22vw, (min-width: 640px) 30vw, 45vw';
const LAYERS_BUTTON = `${HIT_ALL[6]} absolute top-2 right-2 z-10 flex size-8 cursor-pointer items-center justify-center rounded-full bg-[rgb(15_20_20/0.72)] text-white/85 backdrop-blur-md transition-colors hover:bg-[rgb(15_20_20/0.9)] hover:text-white`;
const PREMIERE_BADGE =
  'absolute top-2 left-2 z-10 inline-flex h-[22px] items-center gap-1 rounded-full bg-[rgb(23_23_23/0.6)] px-2 text-caption font-medium text-white backdrop-blur-md shadow-[inset_0_0.5px_0.5px_0_rgb(255_255_255/0.06)]';

type Props = Readonly<{
  eager?: boolean;
  mode: 'watched' | 'watching';
  onOpen: (tile: AppWelcomeTile) => void;
  onTap: (tile: AppWelcomeTile) => void;
  state: AppWelcomeState;
  tile: AppWelcomeTile;
}>;

/**
 * One poster tile in the Watching or Watched grid. Hover/focus seeds the
 * series and preloads its focus card so tapping feels instant.
 */
const WelcomeTile = memo(function WelcomeTile({
  eager = false,
  mode,
  onOpen,
  onTap,
  state,
  tile,
}: Props) {
  const { intent } = useIntentSeed(tile.seriesId);
  const preload = () => {
    intent();
    void preloadSeriesCard(tile.seriesId);
  };
  const answered = Boolean(state);
  const heldWatching =
    mode === 'watched' && isWatchingState(state) && state !== null;
  const answerLabel = heldWatching
    ? fill(WELCOME_COPY.watched.onWatching, { label: state.label })
    : (state?.label ?? '');
  const imageClass = cn(
    'rounded-[inherit] object-cover transition-[filter,transform] duration-150 ease-out group-hover:scale-[1.02]',
    answered && SEEN_IMAGE,
  );
  const loading = eager ? 'eager' : 'lazy';
  const tileAria = answered ? `${tile.title}, ${answerLabel}` : tile.title;
  const layersAria = fill(WELCOME_COPY.watched.seasons, { title: tile.title });
  const handleTap = () => onTap(tile);
  const handleLayers = () => onOpen(tile);

  return (
    <div
      className="group relative flex flex-col gap-2"
      data-welcome-tile={tile.seriesId}
    >
      <div className="relative aspect-2/3 overflow-hidden rounded-12 bg-white/6">
        <button
          aria-label={tileAria}
          className="image-rim relative block size-full cursor-pointer rounded-[inherit] text-left transition-transform duration-150 ease-out active:scale-96"
          onClick={handleTap}
          onFocus={preload}
          onPointerEnter={preload}
          onTouchStart={preload}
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
              <Icon glyph={calendarGlyph} size={11} />
              <span>{tile.premiere}</span>
            </span>
          ) : null}
          {answered ? (
            <MarkSwap className={SEEN_MARK} swapKey={answerLabel}>
              <span className={SEEN_DISC}>
                <Icon glyph={checkGlyph} size={13} />
              </span>
              <span className="max-w-[90%] truncate px-2 text-center text-white">
                {answerLabel}
              </span>
            </MarkSwap>
          ) : mode === 'watched' ? (
            <span className={EYE_MARK}>
              <Icon glyph={eyeGlyph} size={13} />
            </span>
          ) : null}
        </button>
        {mode === 'watched' && !heldWatching ? (
          <button
            aria-label={layersAria}
            className={LAYERS_BUTTON}
            onClick={handleLayers}
            onFocus={preload}
            onPointerEnter={preload}
            type="button"
          >
            <Icon glyph={seasonGlyph} size={14} />
          </button>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-0.5 px-0.5">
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
