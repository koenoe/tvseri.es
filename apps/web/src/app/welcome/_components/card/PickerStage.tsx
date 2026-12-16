'use client';

import type { AppWelcome, EpisodeRef } from '@tvseri.es/schemas';
import type { MouseEvent } from 'react';

import { HIT_Y } from '@/components/ui/button/hitArea';
import { chevronLeftGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { picksEpisode } from '@/lib/welcome/answers';

import SeasonStops from './SeasonStops';
import UpToPicker from './UpToPicker';

const BACK = cn(
  'relative inline-flex cursor-pointer select-none items-center gap-1.5 py-1 text-body-sm font-medium text-white/80 transition-[color,scale] duration-150 hover:text-white active:scale-96',
  HIT_Y[6],
);

/**
 * The focus card's picker stage: Back to its answers over the episode
 * picker (Watching's, and Watched's for a one-season series) or Watched's
 * season stops
 */
export default function PickerStage({
  failed,
  mode,
  onBack,
  onEpisode,
  onRetry,
  onSeason,
  seasons,
  seriesId,
  welcome,
}: Readonly<{
  /** The card's seed of the series failed */
  failed: boolean;
  mode: 'watched' | 'watching';
  onBack: (event: MouseEvent<HTMLElement>) => void;
  onEpisode: (ref: EpisodeRef) => void;
  onRetry: () => void;
  onSeason: (seasonNumber: number) => void;
  seasons: ReadonlyArray<number>;
  seriesId: number;
  welcome: AppWelcome;
}>) {
  return (
    <div className="flex w-full flex-col items-start gap-3.5">
      <button className={BACK} onClick={onBack} type="button">
        <Icon glyph={chevronLeftGlyph} size={14} />
        <span>{welcome.actions.back}</span>
      </button>
      {picksEpisode(mode, seasons) ? (
        <UpToPicker
          failed={failed}
          onPick={onEpisode}
          onRetry={onRetry}
          seasons={seasons.length}
          seriesId={seriesId}
          welcome={welcome}
        />
      ) : (
        <SeasonStops onPick={onSeason} seasons={seasons} welcome={welcome} />
      )}
    </div>
  );
}
