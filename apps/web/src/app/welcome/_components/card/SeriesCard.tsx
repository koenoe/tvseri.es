'use client';

import type {
  AppWelcome,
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
import {
  arrowLeftGlyph,
  bookmarkGlyph,
  checkGlyph,
  playGlyph,
  seasonGlyph,
} from '@/components/ui/icon/glyphs';
import { ArtPlaceholder } from '@/components/ui/tile/PosterArt';
import cn from '@/lib/cn';
import { ensureSeries } from '@/lib/marking/ensureSeries';
import {
  useMarkingStore,
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';
import { seasonsToOffer, type WelcomeAnswer } from '@/lib/welcome/answers';
import { fill } from '@/lib/welcome/copy';

import useSeriesCard from '../../_lib/useSeriesCard';
import SeriesCardMeta from './SeriesCardMeta';
import UpToPicker from './UpToPicker';
import useCardMotion from './useCardMotion';

const PAGE_FALLBACK = '#1c2223';

type Props = Readonly<{
  mode: 'watched' | 'watching';
  onAnswer: (tile: AppWelcomeTile, answer: WelcomeAnswer) => void;
  onClose: () => void;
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
  const chooseWatchlist = () => choose({ kind: 'watchlist' });
  const chooseStarted = () => choose({ kind: 'started' });
  const chooseSeenAll = () => choose({ kind: 'seenAll' });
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
                {mode === 'watching' && pickingUpTo && seriesId !== null ? (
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
                    <UpToPicker
                      onPick={chooseEpisode}
                      seriesId={seriesId}
                      welcome={welcome}
                    />
                  </div>
                ) : (
                  <>
                    <SeriesCardMeta card={card} fallbackTitle={current.title} />
                    {mode === 'watching' ? (
                      current.premiere ? (
                        <div className="flex flex-col items-start gap-3">
                          <p className="text-body-sm text-white/75">
                            {fill(welcome.watching.notOut, {
                              premiere: current.premiere,
                            })}
                          </p>
                          <div className="flex flex-wrap gap-2.5">
                            <Button
                              icon={bookmarkGlyph}
                              onClick={chooseWatchlist}
                              size="lg"
                              variant="primary"
                            >
                              {welcome.watching.answers.watchlist}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex w-full flex-col items-start gap-3">
                          <p className="text-body-sm font-medium text-white/75">
                            {welcome.watching.question}
                          </p>
                          <div className="grid w-full grid-cols-2 gap-2.5 md:grid-cols-3">
                            <Button
                              className="w-full justify-center"
                              icon={seasonGlyph}
                              onClick={openUpTo}
                              size="lg"
                              variant="primary"
                            >
                              {welcome.watching.answers.upTo}
                            </Button>
                            <Button
                              className="w-full justify-center"
                              icon={playGlyph}
                              onClick={chooseStarted}
                              size="lg"
                              variant="glass"
                            >
                              {welcome.watching.answers.started}
                            </Button>
                            <Button
                              className="w-full justify-center max-md:col-span-2"
                              icon={checkGlyph}
                              onClick={chooseSeenAll}
                              size="lg"
                              variant="glass"
                            >
                              {welcome.watching.answers.seenAll}
                            </Button>
                          </div>
                        </div>
                      )
                    ) : (
                      <div className="flex flex-col items-start gap-3">
                        <p className="text-body-sm font-medium text-white/75">
                          {welcome.watched.question}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            icon={checkGlyph}
                            onClick={chooseSeenAll}
                            size="lg"
                            variant="primary"
                          >
                            {welcome.watched.allOfIt}
                          </Button>
                          {seasons.slice(0, -1).map((seasonNumber) => {
                            const label = fill(welcome.watched.upToSeason, {
                              n: seasonNumber,
                            });
                            const chooseSeason = () =>
                              choose({ kind: 'season', seasonNumber });
                            return (
                              <Button
                                key={seasonNumber}
                                onClick={chooseSeason}
                                size="lg"
                                variant="glass"
                              >
                                {label}
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    )}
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
