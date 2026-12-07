'use client';

import type { EpisodeRef } from '@tvseri.es/schemas';
import { memo, useMemo } from 'react';

import { didNotLoad } from '@/components/ui/error/unavailableCopy';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL, GHOST_LOOK } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { codeOf } from '@/lib/marking/progress';
import {
  guestFaces,
  starringFaces,
  toRollBlocks,
} from '@/lib/series/episodeCredits';
import { useEpisodeCredits } from '@/lib/series/useEpisodeData';
import CreditsRoll from './CreditsRoll';
import EpisodeFaces from './EpisodeFaces';

type Props = Readonly<{
  seriesId: number;
  episode: EpisodeRef;
  part: 'faces' | 'roll';
}>;

const GHOST = {
  failed: `${GHOST_LOOK.failed} bg-black/20`,
  loading: `border-2 border-white/20 ${GHOST_FILL}`,
} as const;

const ghost = (count: number, size: string, look: keyof typeof GHOST) => {
  const faceClasses = `${size} ${GHOST[look]} -mr-4 rounded-full max-lg:size-[60px] max-[56rem]:mr-0 max-[56rem]:-ml-3`;
  return Array.from({ length: count }, (_, index) => (
    <span className={faceClasses} key={index} />
  ));
};

/**
 * Holds the faces' space while the credits load (no shift when they land);
 * when they failed, dashed slots in the same space and one line.
 */
function FacesSkeleton({
  look = 'loading',
}: Readonly<{ look?: keyof typeof GHOST }>) {
  const frameClass = cn('flex flex-col gap-3', look === 'loading' && PULSE);
  const hidden = look === 'loading' ? true : undefined;
  const slot = look === 'failed' ? 'credits-unavailable' : undefined;
  return (
    <div aria-hidden={hidden} className={frameClass} data-slot={slot}>
      <span className="h-5 text-meta text-white/80">
        {look === 'failed' ? didNotLoad('The credits') : null}
      </span>
      <div className="flex pr-4 pb-6 lg:pb-[46px] max-[56rem]:pb-0 max-[56rem]:pl-3">
        {ghost(6, 'size-[88px]', look)}
      </div>
      <span className="h-5 max-lg:hidden" />
      <div className="flex pr-4 pb-10 max-lg:hidden">
        {ghost(7, 'size-[60px]', look)}
      </div>
    </div>
  );
}

/** The episode's people (one read, shared by both parts). */
function EpisodeCast({ episode, part, seriesId }: Props) {
  const credits = useEpisodeCredits(seriesId, episode);
  const view = useMemo(
    () =>
      credits
        ? {
            blocks: toRollBlocks(credits),
            guests: guestFaces(credits),
            starring: starringFaces(credits),
          }
        : null,
    [credits],
  );

  if (part === 'roll') {
    const episodeCode = codeOf(episode);
    return view ? <CreditsRoll blocks={view.blocks} key={episodeCode} /> : null;
  }
  if (credits === undefined) {
    return <FacesSkeleton />;
  }
  if (!view) {
    return <FacesSkeleton look="failed" />;
  }
  return (
    <>
      <EpisodeFaces label="Guest starring" people={view.guests} size="large" />
      <EpisodeFaces
        className="max-lg:hidden"
        label="Starring"
        people={view.starring}
        size="small"
      />
    </>
  );
}

const MemoEpisodeCast = memo(EpisodeCast);
MemoEpisodeCast.displayName = 'EpisodeCast';
export default MemoEpisodeCast;
