'use client';

import { type AnimationEvent, memo } from 'react';

import BackgroundImage from '@/components/background/BackgroundImage';
import HeroArt from '@/components/background/HeroArt';
import cn from '@/lib/cn';
import styles from './spotlight.module.css';
import type { StageLayer } from './stage';

const IMAGE = 'absolute inset-0 object-[center_top] md:object-[center_25%]';

/** The phone's art starts 47px above the screen: the header tint starts on screen */
const TINT = 'inset-x-0 top-[47px] md:top-0';

/**
 * One slide's artwork on the stage: its backdrop with the hero shade
 * (`HeroArt`: the ambient glow, the dissolve, the tints) in its own colour,
 * as one layer, so the shade crossfades with the picture (and with the page
 * colour under it) instead of jumping to the new colour. Only the
 * slides on the stage are in the page; the first one is the LCP: eager,
 * high priority, no fade. Memoised: it re-renders only when its layer
 * changes, not on the carousel's pauses and dot presses.
 */
function Artwork({
  backdrop,
  color,
  layer,
  onLoaded,
  onSettled,
  priority,
}: Readonly<{
  backdrop: string;
  color: string;
  layer: StageLayer;
  /** its backdrop has loaded (or failed): a waiting layer can fade in */
  onLoaded: (key: number) => void;
  /** it is fully in: the layers under it can go */
  onSettled: (key: number) => void;
  priority: boolean;
}>) {
  const classes = cn(
    'absolute inset-0',
    layer.entering && (layer.waiting ? styles.waiting : styles.fadeIn),
  );
  const handleAnimationEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onSettled(layer.key);
    }
  };
  const handleLoad = layer.waiting ? () => onLoaded(layer.key) : undefined;

  return (
    <div
      className={classes}
      data-spotlight-layer={layer.index}
      onAnimationEnd={layer.entering ? handleAnimationEnd : undefined}
    >
      <HeroArt
        color={color}
        image={backdrop}
        kind="spotlight"
        tintClassName={TINT}
      >
        {backdrop ? (
          <BackgroundImage
            className={IMAGE}
            onError={handleLoad}
            onLoad={handleLoad}
            priority={priority}
            src={backdrop}
          />
        ) : null}
      </HeroArt>
    </div>
  );
}

const MemoArtwork = memo(Artwork);
MemoArtwork.displayName = 'Artwork';

export default MemoArtwork;
