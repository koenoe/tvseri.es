'use client';

import type { AppWelcome } from '@tvseri.es/schemas';
import type { MouseEvent } from 'react';

import { COMPACT_SEASON_LIMIT } from '@/components/marking/UpToParts';
import Button from '@/components/ui/button/Button';
import {
  bookmarkGlyph,
  checkGlyph,
  playGlyph,
  seasonGlyph,
} from '@/components/ui/icon/glyphs';
import { picksEpisode, type WelcomeAnswer } from '@/lib/welcome/answers';
import { fill } from '@/lib/welcome/copy';

import { PICKER_NOTE } from './PickerPanel';

const ANSWER_BUTTON = 'shrink-0 whitespace-nowrap';

type Props = Readonly<{
  mode: 'watched' | 'watching';
  onChoose: (answer: WelcomeAnswer) => void;
  /** Opens the card's picker; its button takes focus back when the picker closes (`data-stage-focus`) */
  onOpenUpTo: (event: MouseEvent<HTMLElement>) => void;
  premiere: string | null;
  seasons: ReadonlyArray<number>;
  welcome: AppWelcome;
}>;

/**
 * The focus card's answer controls: Watchlist for any unaired series (both
 * Watching and Watched), Watching's two choices (Up to / Just started: a
 * series seen all of belongs on Watched), or Watched's: All of it, and the
 * stops that put it on Stopped (Stopped after Sn; for one season, Stopped
 * part way…, which opens the episode picker), with the note that says so.
 * Buttons wrap rather than truncate so every choice
 * reads in full.
 */
export default function SeriesCardAnswers({
  mode,
  onChoose,
  onOpenUpTo,
  premiere,
  seasons,
  welcome,
}: Props) {
  const chooseWatchlist = () => onChoose({ kind: 'watchlist' });
  const chooseStarted = () => onChoose({ kind: 'started' });
  const chooseSeenAll = () => onChoose({ kind: 'seenAll' });

  if (premiere) {
    const notOutLine = fill(welcome.watching.notOut, { premiere });
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-body-sm text-pink-light">{notOutLine}</p>
        <div className="flex flex-wrap gap-2.5">
          <Button
            className={ANSWER_BUTTON}
            icon={bookmarkGlyph}
            onClick={chooseWatchlist}
            size="lg"
            variant="primary"
          >
            {welcome.watching.answers.watchlist}
          </Button>
        </div>
      </div>
    );
  }

  if (mode === 'watching') {
    return (
      <div className="flex w-full flex-col items-start gap-3">
        <p className="text-body-sm font-medium text-white/80">
          {welcome.watching.question}
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            className={ANSWER_BUTTON}
            data-stage-focus=""
            icon={seasonGlyph}
            onClick={onOpenUpTo}
            size="lg"
            variant="primary"
          >
            {welcome.watching.answers.upTo}
          </Button>
          <Button
            className={ANSWER_BUTTON}
            icon={playGlyph}
            onClick={chooseStarted}
            size="lg"
            variant="glass"
          >
            {welcome.watching.answers.started}
          </Button>
        </div>
      </div>
    );
  }

  const stopSeasons = seasons.slice(0, -1);
  const pickSeasonStop = (seasonNumber: number) =>
    onChoose({ kind: 'season', seasonNumber });
  const compactStops = seasons.length > COMPACT_SEASON_LIMIT;
  const partWay = picksEpisode(mode, seasons);
  const stops = compactStops || partWay || stopSeasons.length > 0;

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-body-sm font-medium text-white/80">
        {welcome.watched.question}
      </p>
      <div className="flex flex-wrap gap-2.5">
        <Button
          className={ANSWER_BUTTON}
          icon={checkGlyph}
          onClick={chooseSeenAll}
          size="lg"
          variant="primary"
        >
          {welcome.watched.allOfIt}
        </Button>
        {compactStops || partWay ? (
          <Button
            className={ANSWER_BUTTON}
            data-stage-focus=""
            icon={seasonGlyph}
            onClick={onOpenUpTo}
            size="lg"
            variant="glass"
          >
            {partWay
              ? welcome.watched.stoppedPartWay
              : welcome.watched.pickSeason}
          </Button>
        ) : (
          stopSeasons.map((seasonNumber) => {
            const label = fill(welcome.watched.stoppedAfter, {
              label: `S${seasonNumber}`,
            });
            const chooseSeason = () => pickSeasonStop(seasonNumber);
            return (
              <Button
                className={ANSWER_BUTTON}
                key={seasonNumber}
                onClick={chooseSeason}
                size="lg"
                variant="glass"
              >
                {label}
              </Button>
            );
          })
        )}
      </div>
      {stops ? <p className={PICKER_NOTE}>{welcome.watched.stopNote}</p> : null}
    </div>
  );
}
