'use client';

import Image from 'next/image';
import { useCallback, useState } from 'react';

import { checkGlyph, eyeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import MarkSwap from '@/components/ui/icon/MarkSwap';
import {
  EYE_MARK,
  SEEN_DISC,
  SEEN_IMAGE,
  SEEN_MARK,
} from '@/components/ui/tile/seenMark';
import cn from '@/lib/cn';
import { useSeriesProgress } from '@/lib/marking/hooks';
import { useMarkingStoreApi } from '@/lib/marking/MarkingProvider';
import useIntentSeed from '@/lib/marking/useIntentSeed';
import useMarking from '@/lib/marking/useMarking';
import type { SeenShow } from '@/lib/profile/unseenShows';

/**
 * One way only: a tap marks the show seen through the core's `markSeen` (every
 * aired episode, "I don't remember", as "Finished it all": out of this year's
 * stats and history), and never unmarks anything. Shows in your lists are never
 * offered, a finished one (`isFinished`) can't be tapped, and one with any
 * history is left alone. The core's toast carries the Undo.
 */
export default function SeenTile({
  onSeen,
  seen,
  show,
}: Readonly<{
  onSeen: (seriesId: number) => void;
  seen: boolean;
  show: SeenShow;
}>) {
  const marking = useMarking();
  const store = useMarkingStoreApi();
  const progress = useSeriesProgress(show.id);
  const { intent, run } = useIntentSeed(show.id);
  const [marked, setMarked] = useState(false);
  const isSeen = seen || marked || progress?.isFinished === true;

  const markSeen = useCallback(() => {
    if (isSeen) {
      return;
    }
    setMarked(true);
    onSeen(show.id);
    run(() => {
      // Decided again once the show is loaded: any history at all and the
      // show is left alone (never re-marked, never unmarked)
      const view = store.getState().series[show.id]?.view;
      if (view && Object.keys(view.watched).length === 0) {
        marking.markSeen(show.id, show.title);
      }
    });
  }, [isSeen, marking, onSeen, run, show.id, show.title, store]);

  const imageClass = cn(
    'object-cover transition-[filter]',
    isSeen && SEEN_IMAGE,
  );
  const seenDisabled = isSeen || undefined;
  const label = `${show.title}, ${isSeen ? 'seen' : 'mark as seen'}`;
  return (
    <button
      aria-disabled={seenDisabled}
      aria-label={label}
      className="relative block cursor-pointer overflow-hidden rounded-8 text-left aria-disabled:cursor-default"
      onClick={markSeen}
      onFocus={intent}
      onPointerEnter={intent}
      onTouchStart={intent}
      title={show.title}
      type="button"
    >
      <span className="image-rim relative block aspect-2/3 rounded-[inherit] bg-white/8">
        {show.posterImage ? (
          <Image
            alt=""
            className={imageClass}
            fill
            sizes="(min-width: 640px) 100px, 25vw"
            src={show.posterImage}
          />
        ) : null}
      </span>
      <MarkSwap
        className={isSeen ? SEEN_MARK : EYE_MARK}
        swapKey={isSeen ? 'seen' : 'eye'}
      >
        {isSeen ? (
          <>
            <span className={SEEN_DISC}>
              <Icon glyph={checkGlyph} size={13} />
            </span>
            Seen
          </>
        ) : (
          <Icon glyph={eyeGlyph} size={13} />
        )}
      </MarkSwap>
    </button>
  );
}
