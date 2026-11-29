'use client';

import Image from 'next/image';
import { memo, type SyntheticEvent, useCallback } from 'react';
import { pictureShade } from '@/components/ui/picture/pictureShade';
import { TitleArtShade } from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import { PICTURE_BLEED } from '../pictureCard';
import { COUNTDOWN_FADE } from './countdownLayout';

const { backdrop: FEATURE_BACKDROP } = titleArt({ variant: 'feature' });

/**
 * One premiere's backdrop layer under the Feature variant's shade
 * (`TitleArtShade`, in the picture's colour), opaque while it is shown.
 * Memoised: a dot press re-renders only the layers whose `on` changed.
 */
function CountdownBackdrop({
  backdrop,
  color,
  index,
  on,
  onLoaded,
}: Readonly<{
  backdrop: string;
  /** The API's `backdropColor` ('#000000' when unknown) */
  color: string;
  index: number;
  on: boolean;
  /** decoded (or failed): its turn can come */
  onLoaded: (index: number) => void;
}>) {
  const onLoad = useCallback(
    (event: SyntheticEvent<HTMLImageElement>) => {
      // decoded before it fades in, so the fade never shows a half-drawn image
      event.currentTarget
        .decode()
        .catch(() => undefined)
        .then(() => onLoaded(index));
    },
    [index, onLoaded],
  );
  // a backdrop that can't load still gets its turn, on the shade alone
  const onError = useCallback(() => onLoaded(index), [index, onLoaded]);
  const shade = pictureShade(color);
  const layer = cn(
    PICTURE_BLEED,
    COUNTDOWN_FADE,
    on ? 'z-1 opacity-100' : 'z-0 opacity-0 delay-300',
  );
  return (
    <div
      aria-hidden="true"
      className={layer}
      data-countdown-backdrop={index}
      style={shade}
    >
      <Image
        alt=""
        className={FEATURE_BACKDROP}
        fill
        onError={onError}
        onLoad={onLoad}
        sizes="(min-width: 1280px) 1216px, calc(100vw - 32px)"
        src={backdrop}
      />
      {/* on a phone the count and the label run up the tall card, past
          the Feature's foot shade: its deeper stack layer (an override) */}
      <TitleArtShade extra="stack" variant="feature" />
    </div>
  );
}

const MemoCountdownBackdrop = memo(CountdownBackdrop);
MemoCountdownBackdrop.displayName = 'CountdownBackdrop';

export default MemoCountdownBackdrop;
