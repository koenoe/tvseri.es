'use client';

import type {
  AppWelcome,
  AppWelcomeTile,
  EpisodeRef,
} from '@tvseri.es/schemas';
import * as m from 'motion/react-m';
import Image from 'next/image';
import { type CSSProperties, type MouseEvent, useState } from 'react';
import { toPageColor } from '@/components/background/pageColor';
import SwapIn from '@/components/motion/SwapIn';
import { HIT_Y } from '@/components/ui/button/hitArea';
import LargeDialog from '@/components/ui/dialog/LargeDialog';
import { STILL_LAYER, WORDS_FADE_IN } from '@/components/ui/dialog/stillLayer';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { chevronLeftGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { ArtPlaceholder } from '@/components/ui/tile/PosterArt';
import cn from '@/lib/cn';
import { seasonsToOffer, type WelcomeAnswer } from '@/lib/welcome/answers';
import { fill } from '@/lib/welcome/copy';

import useSeriesCard from '../../_lib/useSeriesCard';
import PickerPanel from './PickerPanel';
import SeriesCardAnswers from './SeriesCardAnswers';
import SeriesCardMeta from './SeriesCardMeta';
import { TEXT_SCRIM, TEXT_SCRIM_STYLE } from './surfaces';
import UpToPicker from './UpToPicker';
import useCardMotion from './useCardMotion';
import useSeriesSeed from './useSeriesSeed';
import useStageFocus from './useStageFocus';

/**
 * Soft tinted vignette over the backdrop so the artwork breathes cleanly in the
 * upper-center while edges and the bottom-left glass panel stay high-contrast.
 */
const FOCUS_SCRIM_STYLE: CSSProperties = {
  backgroundImage:
    'linear-gradient(180deg, color-mix(in srgb, var(--color-page) 36%, transparent) 0%, color-mix(in srgb, var(--color-page) 18%, transparent) 38%, color-mix(in srgb, var(--color-page) 86%, black) 100%), radial-gradient(ellipse 75% 70% at 54% 42%, transparent 32%, color-mix(in srgb, var(--color-page) 74%, black) 100%)',
};

/** A season stop: 40px drawn, 44px to the pointer (the rows are 10px apart) */
const SEASON_STOP = `${HIT_Y[2]} relative flex min-h-10 cursor-pointer select-none items-center justify-center rounded-10 bg-white/6 px-3 text-body-sm font-medium whitespace-nowrap text-white/80 tabular-nums shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] transition-[background-color,color,scale] duration-150 hover:bg-white/14 hover:text-white active:scale-96`;

/** The words bottom-left over the still (from 56rem), under it on a phone */
const WORDS_COLUMN = cn(
  'relative mt-auto mb-8 ml-10 flex max-w-[660px] flex-col items-start gap-5 lg:mb-12 lg:ml-14 max-[56rem]:mb-0 max-[56rem]:ml-0 max-[56rem]:max-w-none max-[56rem]:px-5 max-[56rem]:pb-[max(24px,env(safe-area-inset-bottom))]',
  TEXT_SCRIM,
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
  const seriesId = current?.seriesId ?? null;
  const card = useSeriesCard(seriesId);
  const { failed, retry, view } = useSeriesSeed(seriesId);
  const [pickingUpToFor, setPickingUpToFor] = useState<number | null>(null);
  const stage = useStageFocus<HTMLDivElement>();

  const pickingUpTo = seriesId !== null && pickingUpToFor === seriesId;
  const pageColor = toPageColor(card?.backdropColor ?? current?.backdropColor);
  const surfaceStyle = { '--color-page': pageColor } as CSSProperties;
  const dialogTitle = current?.title ?? '';
  const backButtonClass = cn(
    'relative inline-flex cursor-pointer select-none items-center gap-1.5 py-1 text-body-sm font-medium text-white/80 transition-[color,scale] duration-150 hover:text-white active:scale-96',
    HIT_Y[6],
  );

  const choose = (answer: WelcomeAnswer) => {
    if (!current) {
      return;
    }
    setPickingUpToFor(null);
    onAnswer(current, answer);
    close(false);
  };
  const chooseEpisode = (ref: EpisodeRef) => choose({ kind: 'upTo', ref });
  const openUpTo = (event: MouseEvent<HTMLElement>) =>
    stage.swap(event.currentTarget, () => setPickingUpToFor(seriesId));
  const backFromUpTo = (event: MouseEvent<HTMLElement>) =>
    stage.swap(event.currentTarget, () => setPickingUpToFor(null));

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
          <div className={stillLayerClass}>
            {card?.backdrop ? (
              <Image
                alt=""
                className="object-cover object-[center_22%]"
                fill
                loading="eager"
                sizes="(max-width: 639px) 100vw, 1320px"
                src={card.backdrop}
              />
            ) : card === null ? (
              <ArtPlaceholder />
            ) : (
              <span
                aria-hidden="true"
                className={cn(
                  'block size-full bg-[radial-gradient(ellipse_75%_65%_at_55%_36%,rgb(255_255_255/0.09),transparent_70%)]',
                  PULSE,
                )}
              />
            )}
            <span
              aria-hidden="true"
              className="absolute inset-0"
              style={FOCUS_SCRIM_STYLE}
            />
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[65%] bg-[linear-gradient(0deg,var(--color-page),color-mix(in_srgb,var(--color-page)_82%,transparent)_42%,transparent)] min-[56rem]:hidden"
            />
          </div>
          <m.div
            className="relative flex flex-1 flex-col pt-16"
            {...WORDS_FADE_IN}
          >
            <div
              className={WORDS_COLUMN}
              ref={stage.ref}
              style={TEXT_SCRIM_STYLE}
            >
              <SwapIn
                className="flex w-full flex-col items-start gap-5"
                swapKey={stageKey}
              >
                {pickingUpTo && seriesId !== null ? (
                  <div className="flex w-full flex-col items-start gap-3.5">
                    <button
                      className={backButtonClass}
                      onClick={backFromUpTo}
                      type="button"
                    >
                      <Icon glyph={chevronLeftGlyph} size={14} />
                      <span>{welcome.actions.back}</span>
                    </button>
                    {mode === 'watching' ? (
                      <UpToPicker
                        failed={failed}
                        onPick={chooseEpisode}
                        onRetry={retry}
                        seasons={seasons.length}
                        seriesId={seriesId}
                        welcome={welcome}
                      />
                    ) : (
                      <PickerPanel
                        note={welcome.watched.seasonNote}
                        title={welcome.watched.question}
                      >
                        {/* 4px all round inside the scroll, so a stop's focus ring and reach aren't clipped */}
                        <div className="-m-1 grid max-h-[208px] grid-cols-2 gap-2.5 overflow-y-auto overscroll-contain p-1 pr-2 [scrollbar-width:thin] min-[400px]:grid-cols-3 sm:grid-cols-4">
                          {seasons.slice(0, -1).map((seasonNumber) => {
                            const pick = () =>
                              choose({ kind: 'season', seasonNumber });
                            return (
                              <button
                                className={SEASON_STOP}
                                key={seasonNumber}
                                onClick={pick}
                                type="button"
                              >
                                {fill(welcome.watched.season, {
                                  n: seasonNumber,
                                })}
                              </button>
                            );
                          })}
                        </div>
                      </PickerPanel>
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
