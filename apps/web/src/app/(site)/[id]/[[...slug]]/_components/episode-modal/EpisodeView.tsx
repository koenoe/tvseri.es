'use client';

import { compareEpisodes, type EpisodeRef } from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { type CSSProperties, type RefObject, useMemo, useState } from 'react';
import { EASE_OUT } from '@/components/motion/ease';
import PageSlide from '@/components/motion/PageSlide';
import { PICTURE_SURFACE_LG } from '@/components/ui/picture/pictureSurface';
import cn from '@/lib/cn';
import { codeOf } from '@/lib/marking/progress';
import { stepEpisode } from '@/lib/series/episodes/episodeSteps';
import type { ShowSummary } from '@/lib/series/showSummary';
import useSeasonEpisodes from '@/lib/series/useSeasonEpisodes';
import Still from '../episodes/Still';
import EpisodeCast from './EpisodeCast';
import EpisodeFacts from './EpisodeFacts';
import RecordStub from './RecordStub';

const DIM = 'color-mix(in srgb, var(--color-page) 60%, black)';
const dim = (alpha: number) =>
  `color-mix(in srgb, ${DIM} ${alpha}%, transparent)`;
const DIM_STYLE: CSSProperties = {
  backgroundImage: `linear-gradient(0deg, ${dim(90)} 0%, transparent 45%), linear-gradient(90deg, ${dim(96)} 0%, ${dim(82)} 34%, ${dim(25)} 58%, ${dim(70)} 78%, ${dim(92)} 100%)`,
};
const PHONE_FADE: CSSProperties = {
  backgroundImage:
    'linear-gradient(0deg, color-mix(in srgb, var(--color-page) 70%, black), transparent)',
};

const STILL_LAYER = cn(
  'absolute inset-0 overflow-hidden max-[56rem]:relative max-[56rem]:h-[300px] max-[56rem]:shrink-0',
  PICTURE_SURFACE_LG,
);

/**
 * A slow 6% Ken Burns push once the modal has settled. A step to another
 * episode cross-fades the new still in over the old one (the old fades
 * out), as its words slide in (`PageSlide`); the first still is just there.
 */
const KEN_BURNS = {
  animate: { opacity: 1, scale: 1.06 },
  exit: { opacity: 0, transition: { duration: 0.2, ease: EASE_OUT } },
  transition: {
    opacity: { duration: 0.28, ease: EASE_OUT },
    // a drift, not an arrival: Motion's gentle ease-out, which EASE_OUT
    // would spend in its first second
    scale: { delay: 0.6, duration: 16, ease: 'easeOut' },
  },
} as const;
const FIRST_STILL = { opacity: 1, scale: 1 } as const;
const STEPPED_STILL = { opacity: 0, scale: 1 } as const;

/**
 * Which way the last step went (1 on, -1 back) and whether there was one:
 * read from the episodes' order, so the ‹ › buttons and ←/→ agree
 */
function useStepDirection(episode: EpisodeRef) {
  const [seen, setSeen] = useState({ direction: 1, episode, stepped: false });
  if (compareEpisodes(episode, seen.episode) !== 0) {
    setSeen({
      direction: compareEpisodes(episode, seen.episode) > 0 ? 1 : -1,
      episode,
      stepped: true,
    });
  }
  return seen;
}

const WORDS =
  'flex w-full flex-col items-start gap-3 lg:gap-4 max-[56rem]:gap-2.5';

const FADE_IN = {
  animate: { opacity: 1 },
  initial: { opacity: 0 },
  transition: { delay: 0.28, duration: 0.35, ease: EASE_OUT },
} as const;

type Props = Readonly<{
  contentRef: RefObject<HTMLDivElement | null>;
  episode: EpisodeRef;
  show: ShowSummary;
  onStep: (direction: -1 | 1) => void;
}>;

/**
 * Below `56rem` (896px) the side-by-side face doesn't fit (the roll keeps
 * 280px, so the title column and RecordStub would squeeze), so portrait
 * tablets and phones take the stacked face, inside the centred panel,
 * scrolling; the stub stays under the faces there (the fixed bar is the phone
 * sheet's: the same element, placed by CSS, so crossing 640px never remounts
 * it). From `56rem` (landscape foldables/tablets at ~900–1023px and desktop)
 * it goes side by side, with the column sitting at the bottom with `mt-auto`,
 * not `bottom: 0`: in a short window it grows down from the top and scrolls,
 * instead of rising out of the panel.
 */
export default function EpisodeView({
  contentRef,
  episode,
  onStep,
  show,
}: Props) {
  const season = useSeasonEpisodes(show.id, episode.seasonNumber);
  const details = season?.episodes.find(
    (item) => item.episodeNumber === episode.episodeNumber,
  );
  const hasPrev = useMemo(
    () => stepEpisode(show.seasons, episode, -1) !== null,
    [episode, show.seasons],
  );
  const hasNext = useMemo(
    () => stepEpisode(show.seasons, episode, 1) !== null,
    [episode, show.seasons],
  );
  const title = details?.title || `Episode ${episode.episodeNumber}`;
  const code = codeOf(episode);
  const airDate = details?.airDate ?? '';
  const loading = season === undefined;
  const runtime = details?.runtime ?? 0;
  const { direction, stepped } = useStepDirection(episode);
  const stillFrom = stepped ? STEPPED_STILL : FIRST_STILL;

  return (
    <div
      className="relative flex min-h-full flex-col max-[56rem]:pb-8 max-sm:pb-[120px]"
      ref={contentRef}
    >
      {/* the still and its dim: one layer from 56rem, where the panel's
          rounded corners clip it (`PICTURE_SURFACE_LG`) */}
      <div className={STILL_LAYER}>
        <AnimatePresence>
          {details ? (
            <m.div
              className="absolute inset-0"
              initial={stillFrom}
              key={code}
              {...KEN_BURNS}
            >
              <Still
                loading="eager"
                sizes="(max-width: 639px) 100vw, 1320px"
                src={details.stillImage}
              />
            </m.div>
          ) : null}
        </AnimatePresence>
        <span
          aria-hidden="true"
          className="absolute inset-0 max-[56rem]:hidden"
          style={DIM_STYLE}
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[180px] min-[56rem]:hidden"
          style={PHONE_FADE}
        />
      </div>
      <m.div
        className="relative flex flex-1 flex-col pt-12 lg:pt-16 max-[56rem]:static max-[56rem]:pt-0"
        {...FADE_IN}
      >
        <div className="relative mt-auto mb-8 ml-10 flex w-[min(480px,calc(100%-392px))] flex-col items-start gap-3 lg:mb-11 lg:ml-16 lg:w-[min(740px,calc(100%-560px))] lg:gap-4 max-[56rem]:mb-0 max-[56rem]:ml-0 max-[56rem]:-mt-[100px] max-[56rem]:w-auto max-[56rem]:gap-2.5 max-[56rem]:px-5">
          {/* a step slides the episode's words the way you went, as the
              calendar's months do; the stub with the arrows stays put */}
          <PageSlide className={WORDS} direction={direction} pageKey={code}>
            <EpisodeFacts
              airDate={airDate}
              episode={episode}
              loading={loading}
              logo={show.logo}
              runtime={runtime}
              seasons={show.seasons}
              seriesId={show.id}
              showTitle={show.title}
              title={title}
            />
            <EpisodeCast episode={episode} part="faces" seriesId={show.id} />
          </PageSlide>
          {/* one element at every width: under the faces, docked to the
              screen's foot on a phone by its own `max-sm:fixed` */}
          <RecordStub
            airDate={airDate}
            episode={episode}
            hasNext={hasNext}
            hasPrev={hasPrev}
            onStep={onStep}
            seriesId={show.id}
            title={title}
          />
        </div>
        <EpisodeCast episode={episode} part="roll" seriesId={show.id} />
      </m.div>
    </div>
  );
}
