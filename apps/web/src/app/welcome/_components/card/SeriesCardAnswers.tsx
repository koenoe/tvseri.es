'use client';

import type { AppWelcome } from '@tvseri.es/schemas';

import { COMPACT_SEASON_LIMIT } from '@/components/marking/UpToParts';
import Button from '@/components/ui/button/Button';
import {
  bookmarkGlyph,
  checkGlyph,
  playGlyph,
  seasonGlyph,
} from '@/components/ui/icon/glyphs';
import type { WelcomeAnswer } from '@/lib/welcome/answers';
import { fill } from '@/lib/welcome/copy';

type Props = Readonly<{
  mode: 'watched' | 'watching';
  onChoose: (answer: WelcomeAnswer) => void;
  onOpenUpTo: () => void;
  premiere: string | null;
  seasons: ReadonlyArray<number>;
  welcome: AppWelcome;
}>;

/**
 * The focus card's answer controls: Watchlist for any unaired series (both
 * Watching and Watched), Watching's three choices (Up to / Just started /
 * Seen it all), or Watched's season stops (All of it + Up to season n).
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
        <p className="text-body-sm text-white/75">{notOutLine}</p>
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
    );
  }

  if (mode === 'watching') {
    return (
      <div className="flex w-full flex-col items-start gap-3">
        <p className="text-body-sm font-medium text-white/75">
          {welcome.watching.question}
        </p>
        <div className="grid w-full grid-cols-2 gap-2.5 md:grid-cols-3">
          <Button
            className="w-full justify-center"
            icon={seasonGlyph}
            onClick={onOpenUpTo}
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
    );
  }

  const stopSeasons = seasons.slice(0, -1);
  const pickSeasonStop = (seasonNumber: number) =>
    onChoose({ kind: 'season', seasonNumber });
  const compactStops = seasons.length > COMPACT_SEASON_LIMIT;

  return (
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
        {compactStops ? (
          <Button
            icon={seasonGlyph}
            onClick={onOpenUpTo}
            size="lg"
            variant="glass"
          >
            Pick a season
          </Button>
        ) : (
          stopSeasons.map((seasonNumber) => {
            const label = fill(welcome.watched.upToSeason, { n: seasonNumber });
            const chooseSeason = () => pickSeasonStop(seasonNumber);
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
          })
        )}
      </div>
    </div>
  );
}
