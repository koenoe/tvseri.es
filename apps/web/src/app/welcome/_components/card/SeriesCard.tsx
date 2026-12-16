'use client';

import type {
  AppWelcome,
  AppWelcomeTile,
  EpisodeRef,
} from '@tvseri.es/schemas';
import * as m from 'motion/react-m';
import { type CSSProperties, type MouseEvent, useState } from 'react';
import { toPageColor } from '@/components/background/pageColor';
import SwapIn from '@/components/motion/SwapIn';
import LargeDialog from '@/components/ui/dialog/LargeDialog';
import { WORDS_FADE_IN } from '@/components/ui/dialog/stillLayer';
import { seasonsToOffer, type WelcomeAnswer } from '@/lib/welcome/answers';
import type { WelcomeCard } from '@/lib/welcome/card';

import useSeriesCard from '../../_lib/useSeriesCard';
import CardStill from './CardStill';
import PickerStage from './PickerStage';
import SeriesCardAnswers from './SeriesCardAnswers';
import SeriesCardMeta from './SeriesCardMeta';
import useCardMotion from './useCardMotion';
import useSeriesSeed from './useSeriesSeed';
import useStageFocus from './useStageFocus';

/** The words bottom-left over the still (from 56rem), under it on a phone */
const WORDS_COLUMN =
  'relative mt-auto mb-8 ml-10 flex max-w-[660px] flex-col items-start gap-5 lg:mb-12 lg:ml-14 max-[56rem]:mb-0 max-[56rem]:ml-0 max-[56rem]:max-w-none max-[56rem]:px-5 max-[56rem]:pb-[max(24px,env(safe-area-inset-bottom))]';

/**
 * The seasons to offer: the viewer's (`seasonsToOffer`) once seeded, the
 * card's aired count before, and the tile's count while the card loads, so
 * the choices (the stops, or Stopped part way…) take their shape on the
 * first frame
 */
const cardSeasons = (
  view: Parameters<typeof seasonsToOffer>[0] | undefined,
  card: WelcomeCard | null | undefined,
  tileSeasons: number | null | undefined,
): ReadonlyArray<number> =>
  view
    ? seasonsToOffer(view)
    : Array.from(
        { length: (card ? card.seasons : tileSeasons) ?? 0 },
        (_, index) => index + 1,
      );

type Props = Readonly<{
  mode: 'watched' | 'watching';
  onAnswer: (tile: AppWelcomeTile, answer: WelcomeAnswer) => void;
  onClose: () => void;
  tile: AppWelcomeTile | null;
  welcome: AppWelcome;
}>;

/**
 * The welcome's series focus card: the episode modal's shell, backdrop tint,
 * still dim, grow motion and words fade-in, with the step's answers at the
 * foot, or its picker (`PickerStage`) in their place.
 */
export default function SeriesCard({
  mode,
  onAnswer,
  onClose,
  tile,
  welcome,
}: Props) {
  const { close, current, isOpen, motion, restoreFocus } = useCardMotion(
    tile,
    onClose,
  );
  const seriesId = current?.seriesId ?? null;
  const card = useSeriesCard(seriesId);
  const { failed, retry, view } = useSeriesSeed(seriesId, tile !== null);
  const [pickingUpToFor, setPickingUpToFor] = useState<number | null>(null);
  const stage = useStageFocus<HTMLDivElement>();

  const pickingUpTo = seriesId !== null && pickingUpToFor === seriesId;
  const pageColor = toPageColor(card?.backdropColor ?? current?.backdropColor);
  const surfaceStyle = { '--color-page': pageColor } as CSSProperties;
  const seasons = cardSeasons(view, card, current?.seasons);
  const dialogTitle = current?.title ?? '';
  const stageKey = pickingUpTo ? `picker-${seriesId}` : `rich-${seriesId}`;

  const choose = (answer: WelcomeAnswer) => {
    if (!current) {
      return;
    }
    setPickingUpToFor(null);
    onAnswer(current, answer);
    close(false);
  };
  // on Watched the episode picked is where the history ends: Stopped part way…
  const chooseEpisode = (ref: EpisodeRef) =>
    choose(
      mode === 'watched' ? { kind: 'stopAt', ref } : { kind: 'upTo', ref },
    );
  const chooseSeason = (seasonNumber: number) =>
    choose({ kind: 'season', seasonNumber });
  const openUpTo = (event: MouseEvent<HTMLElement>) => {
    // the picker reads the seed: one that failed is tried again
    if (failed) {
      retry();
    }
    stage.swap(event.currentTarget, () => setPickingUpToFor(seriesId));
  };
  const backFromUpTo = (event: MouseEvent<HTMLElement>) =>
    stage.swap(event.currentTarget, () => setPickingUpToFor(null));

  return (
    <LargeDialog
      motion={motion}
      onOpenChange={close}
      open={isOpen}
      restoreFocus={restoreFocus}
      title={dialogTitle}
    >
      {current ? (
        <div
          className="relative flex min-h-full flex-col bg-(--color-page)"
          style={surfaceStyle}
        >
          <CardStill card={card} />
          <m.div
            className="relative flex flex-1 flex-col pt-16"
            {...WORDS_FADE_IN}
          >
            <div className={WORDS_COLUMN} ref={stage.ref}>
              <SwapIn
                className="flex w-full flex-col items-start gap-5"
                swapKey={stageKey}
              >
                {pickingUpTo && seriesId !== null ? (
                  <PickerStage
                    failed={failed}
                    mode={mode}
                    onBack={backFromUpTo}
                    onEpisode={chooseEpisode}
                    onRetry={retry}
                    onSeason={chooseSeason}
                    seasons={seasons}
                    seriesId={seriesId}
                    welcome={welcome}
                  />
                ) : (
                  <>
                    <SeriesCardMeta card={card} fallbackTitle={current.title} />
                    <SeriesCardAnswers
                      mode={mode}
                      onChoose={choose}
                      onOpenUpTo={openUpTo}
                      premiere={current.premiere}
                      seasons={seasons}
                      welcome={welcome}
                    />
                  </>
                )}
              </SwapIn>
            </div>
          </m.div>
        </div>
      ) : null}
    </LargeDialog>
  );
}
