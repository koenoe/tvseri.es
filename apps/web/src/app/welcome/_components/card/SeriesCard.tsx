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
  STILL_FADE,
  STILL_LAYER,
  STILL_PHONE_FADE,
  WORDS_FADE_IN,
} from '@/components/ui/dialog/stillLayer';
import {
  arrowLeftGlyph,
  bookmarkGlyph,
  checkGlyph,
  playGlyph,
  seasonGlyph,
  trashGlyph,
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
    if (openId !== null && mode === 'watched' && !view) {
      void ensureSeries(store, openId);
    }
  }, [mode, openId, store, view]);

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
  const chooseRemove = () => choose({ kind: 'remove' });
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
    'max-[56rem]:transition-[height] max-[56rem]:duration-300 max-[56rem]:ease-out',
    pickingUpTo && 'max-[56rem]:h-[180px]',
  );
  const wordsWrapClass = cn(
    'relative mt-auto mb-8 ml-10 flex max-w-[680px] flex-col items-start gap-5 lg:mb-12 lg:ml-16 max-[56rem]:mb-0 max-[56rem]:ml-0 max-[56rem]:px-5',
    pickingUpTo ? 'max-[56rem]:mt-[-48px]' : 'max-[56rem]:mt-[-88px]',
  );

  return (
    <LargeDialog
      motion={motion}
      onOpenChange={close}
      open={isOpen}
      restoreFocus={restoreFocus}
      title={current?.title ?? ''}
    >
      {current ? (
        <div
          className="relative flex min-h-full flex-col bg-(--color-page) max-[56rem]:pb-8"
          style={surfaceStyle}
        >
          <div className={stillLayerClass}>
            {card?.backdrop ? (
              <Image
                alt=""
                className="object-cover"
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
              className={STILL_FADE}
              style={STILL_PHONE_FADE}
            />
          </div>
          <m.div
            className="relative flex flex-1 flex-col pt-12 lg:pt-16 max-[56rem]:static max-[56rem]:pt-0"
            {...WORDS_FADE_IN}
          >
            <div className={wordsWrapClass}>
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
                            {state ? (
                              <Button
                                icon={trashGlyph}
                                onClick={chooseRemove}
                                size="lg"
                                variant="glass"
                              >
                                {welcome.watching.answers.remove}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-start gap-3">
                          <p className="text-body-sm font-medium text-white/75">
                            {welcome.watching.question}
                          </p>
                          <div className="flex flex-wrap gap-2.5">
                            <Button
                              icon={seasonGlyph}
                              onClick={openUpTo}
                              size="lg"
                              variant="primary"
                            >
                              {welcome.watching.answers.upTo}
                            </Button>
                            <Button
                              icon={playGlyph}
                              onClick={chooseStarted}
                              size="lg"
                              variant="glass"
                            >
                              {welcome.watching.answers.started}
                            </Button>
                            <Button
                              icon={checkGlyph}
                              onClick={chooseSeenAll}
                              size="lg"
                              variant="glass"
                            >
                              {welcome.watching.answers.seenAll}
                            </Button>
                            {state ? (
                              <Button
                                icon={trashGlyph}
                                onClick={chooseRemove}
                                size="lg"
                                variant="quiet"
                              >
                                {welcome.watching.answers.remove}
                              </Button>
                            ) : null}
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
                          {state ? (
                            <Button
                              icon={trashGlyph}
                              onClick={chooseRemove}
                              size="lg"
                              variant="quiet"
                            >
                              {welcome.watching.answers.remove}
                            </Button>
                          ) : null}
                        </div>
                        <p className="text-caption text-white/60">
                          {welcome.watched.seasonNote}
                        </p>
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
