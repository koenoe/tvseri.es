'use client';

import type {
  AppWelcome,
  AppWelcomeState,
  AppWelcomeTile,
  EpisodeRef,
} from '@tvseri.es/schemas';
import * as m from 'motion/react-m';
import Image from 'next/image';
import { type CSSProperties, useEffect, useState } from 'react';

import SwapIn from '@/components/motion/SwapIn';
import Button from '@/components/ui/button/Button';
import LargeDialog from '@/components/ui/dialog/LargeDialog';
import {
  STILL_DIM,
  STILL_DIM_STYLE,
  STILL_LAYER,
  WORDS_FADE_IN,
} from '@/components/ui/dialog/stillLayer';
import { arrowLeftGlyph } from '@/components/ui/icon/glyphs';
import { ArtPlaceholder } from '@/components/ui/tile/PosterArt';
import cn from '@/lib/cn';
import { ensureSeries } from '@/lib/marking/ensureSeries';
import {
  useMarkingStore,
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';
import { seasonsToOffer, type WelcomeAnswer } from '@/lib/welcome/answers';

import useSeriesCard from '../../_lib/useSeriesCard';
import SeriesCardAnswers from './SeriesCardAnswers';
import SeriesCardMeta from './SeriesCardMeta';
import UpToPicker from './UpToPicker';
import useCardMotion from './useCardMotion';

const PAGE_FALLBACK = '#1c2223';

type Props = Readonly<{
  mode: 'watched' | 'watching';
  onAnswer: (tile: AppWelcomeTile, answer: WelcomeAnswer) => void;
  onClose: () => void;
  state: AppWelcomeState;
  tile: AppWelcomeTile | null;
  welcome: AppWelcome;
}>;

/**
 * The welcome's series focus card: the episode modal's shell, backdrop tint,
 * still dim, grow motion and words fade-in, with the step's answers at the foot.
 */
export default function SeriesCard({
  mode,
  onAnswer,
  onClose,
  state,
  tile,
  welcome,
}: Props) {
  const { close, current, isOpen, motion, restoreFocus } = useCardMotion(
    tile,
    onClose,
  );
  const card = useSeriesCard(current?.seriesId ?? null);
  const store = useMarkingStoreApi();
  const view = useMarkingStore((s) =>
    current ? s.series[current.seriesId]?.view : undefined,
  );
  const [pickingUpToFor, setPickingUpToFor] = useState<number | null>(null);

  const openId = tile?.seriesId ?? null;
  useEffect(() => {
    if (openId !== null && !view) {
      void ensureSeries(store, openId);
    }
  }, [openId, store, view]);

  const seriesId = current?.seriesId ?? null;
  const pickingUpTo = seriesId !== null && pickingUpToFor === seriesId;
  const pageColor =
    card?.backdropColor ?? current?.backdropColor ?? PAGE_FALLBACK;
  const surfaceStyle = { '--color-page': pageColor } as CSSProperties;

  const choose = (answer: WelcomeAnswer) => {
    if (!current) {
      return;
    }
    setPickingUpToFor(null);
    onAnswer(current, answer);
    close(false);
  };
  const chooseEpisode = (ref: EpisodeRef) => choose({ kind: 'upTo', ref });
  const openUpTo = () => setPickingUpToFor(seriesId);
  const backFromUpTo = () => setPickingUpToFor(null);

  const seasons = view
    ? seasonsToOffer(view)
    : card && card.seasons > 0
      ? Array.from({ length: card.seasons }, (_, index) => index + 1)
      : [];

  const stageKey = pickingUpTo ? `picker-${seriesId}` : `rich-${seriesId}`;
  const stillLayerClass = cn(
    STILL_LAYER,
    'max-[56rem]:absolute max-[56rem]:inset-x-0 max-[56rem]:top-0 max-[56rem]:h-[62dvh]',
  );

  return (
    <LargeDialog
      className="sm:h-[min(560px,calc(100dvh-96px))] sm:w-[min(880px,calc(100vw-96px))]"
      motion={motion}
      onOpenChange={close}
      open={isOpen}
      restoreFocus={restoreFocus}
      title={current?.title ?? ''}
    >
      {current ? (
        <div
          className="relative flex min-h-full flex-col bg-(--color-page)"
          style={surfaceStyle}
        >
          <div className={stillLayerClass}>
            {card?.backdrop ? (
              <Image
                alt=""
                className="object-cover object-top"
                fill
                loading="eager"
                sizes="(max-width: 639px) 100vw, 1320px"
                src={card.backdrop}
              />
            ) : card === null ? (
              <ArtPlaceholder />
            ) : null}
            <span
              aria-hidden="true"
              className={STILL_DIM}
              style={STILL_DIM_STYLE}
            />
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[65%] bg-[linear-gradient(0deg,var(--color-page),color-mix(in_srgb,var(--color-page)_82%,transparent)_42%,transparent)] min-[56rem]:hidden"
            />
          </div>
          <m.div
            className="relative flex flex-1 flex-col pt-12 lg:pt-16 max-[56rem]:pt-16"
            {...WORDS_FADE_IN}
          >
            <div className="relative mt-auto mb-8 ml-8 flex max-w-[600px] flex-col items-start gap-5 lg:mb-10 lg:ml-12 max-[56rem]:mb-0 max-[56rem]:ml-0 max-[56rem]:px-5 max-[56rem]:pb-[max(24px,env(safe-area-inset-bottom))]">
              <SwapIn
                className="flex w-full flex-col items-start gap-5"
                swapKey={stageKey}
              >
                {pickingUpTo && seriesId !== null ? (
                  <div className="flex w-full flex-col items-start gap-3">
                    <div className="flex w-full items-center gap-2">
                      <Button
                        className="-ml-3"
                        icon={arrowLeftGlyph}
                        onClick={backFromUpTo}
                        size="sm"
                        variant="quiet"
                      >
                        {welcome.actions.back}
                      </Button>
                      <h3 className="truncate font-display text-title-3 font-extrabold text-white">
                        {card?.title ?? current.title}
                      </h3>
                    </div>
                    {mode === 'watching' ? (
                      <UpToPicker
                        onPick={chooseEpisode}
                        seriesId={seriesId}
                        welcome={welcome}
                      />
                    ) : (
                      <div className="flex w-full max-w-[600px] flex-col gap-3 rounded-16 bg-white/9 p-4 ring-1 ring-white/10 backdrop-blur-md">
                        <div>
                          <p className="text-body-sm font-semibold text-white">
                            {welcome.watched.question}
                          </p>
                          <p className="text-caption text-white/60">
                            {welcome.watched.seasonNote}
                          </p>
                        </div>
                        <div className="grid max-h-[200px] grid-cols-3 gap-2 overflow-y-auto pr-1 [scrollbar-width:thin] sm:grid-cols-4">
                          {seasons.slice(0, -1).map((seasonNumber) => {
                            const pick = () =>
                              choose({ kind: 'season', seasonNumber });
                            return (
                              <button
                                className="flex h-10 cursor-pointer items-center justify-center rounded-10 bg-white/8 px-3 text-body-sm font-medium text-white tabular-nums ring-1 ring-white/10 transition-colors hover:bg-white/16 active:scale-96"
                                key={seasonNumber}
                                onClick={pick}
                                type="button"
                              >
                                {`Season ${seasonNumber}`}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <SeriesCardMeta card={card} fallbackTitle={current.title} />
                    <SeriesCardAnswers
                      mode={mode}
                      onChoose={choose}
                      onOpenUpTo={openUpTo}
                      premiere={current.premiere}
                      seasons={seasons}
                      state={state}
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
