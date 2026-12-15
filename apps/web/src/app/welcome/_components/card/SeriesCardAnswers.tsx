'use client';

import type { AppWelcome, AppWelcomeState } from '@tvseri.es/schemas';

import { COMPACT_SEASON_LIMIT } from '@/components/marking/UpToParts';
import Button from '@/components/ui/button/Button';
import {
  bookmarkGlyph,
  checkGlyph,
  playGlyph,
  seasonGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import type { WelcomeAnswer } from '@/lib/welcome/answers';
import { fill } from '@/lib/welcome/copy';

type Props = Readonly<{
  mode: 'watched' | 'watching';
  onChoose: (answer: WelcomeAnswer) => void;
  onOpenUpTo: () => void;
  premiere: string | null;
  seasons: ReadonlyArray<number>;
  state: AppWelcomeState;
  welcome: AppWelcome;
}>;

function StatePill({ state }: Readonly<{ state: AppWelcomeState }>) {
  if (!state) {
    return null;
  }
  const glyph =
    state.kind === 'watching'
      ? playGlyph
      : state.kind === 'watchlist'
        ? bookmarkGlyph
        : checkGlyph;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1 text-caption text-white/80">
      <Icon className="shrink-0" glyph={glyph} size={13} />
      <span>{state.label}</span>
    </span>
  );
}

/**
 * The focus card's answer controls: Watchlist for any unaired series (both
 * Watching and Watched), Watching's three choices (Up to / Just started /
 * Seen it all), or Watched's season stops (All of it + Up to season n). When
 * the series is already picked, Remove lets the member take the pick back in
 * place and a quiet pill shows its current state.
 */
export default function SeriesCardAnswers({
  mode,
  onChoose,
  onOpenUpTo,
  premiere,
  seasons,
  state,
  welcome,
}: Props) {
  const chooseWatchlist = () => onChoose({ kind: 'watchlist' });
  const chooseStarted = () => onChoose({ kind: 'started' });
  const chooseSeenAll = () => onChoose({ kind: 'seenAll' });
  const chooseRemove = () => onChoose({ kind: 'remove' });
  const hasState = state !== null;

  if (premiere) {
    const notOutLine = fill(welcome.watching.notOut, { premiere });
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-body-sm text-pink-light">{notOutLine}</p>
        <div className="flex flex-wrap gap-2.5">
          <Button
            icon={bookmarkGlyph}
            onClick={chooseWatchlist}
            size="lg"
            variant="primary"
          >
            {welcome.watching.answers.watchlist}
          </Button>
          {hasState ? (
            <Button onClick={chooseRemove} size="lg" variant="glass">
              {welcome.watching.answers.remove}
            </Button>
          ) : null}
        </div>
        <StatePill state={state} />
      </div>
    );
  }

  if (mode === 'watching') {
    const gridClass = cn(
      'grid w-full grid-cols-2 gap-2.5',
      hasState ? 'md:grid-cols-4' : 'md:grid-cols-3',
    );
    const seenClass = cn(
      'w-full justify-center',
      !hasState && 'max-md:col-span-2',
    );
    return (
      <div className="flex w-full flex-col items-start gap-3">
        <p className="text-body-sm font-medium text-white/75">
          {welcome.watching.question}
        </p>
        <div className={gridClass}>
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
            className={seenClass}
            icon={checkGlyph}
            onClick={chooseSeenAll}
            size="lg"
            variant="glass"
          >
            {welcome.watching.answers.seenAll}
          </Button>
          {hasState ? (
            <Button
              className="w-full justify-center"
              onClick={chooseRemove}
              size="lg"
              variant="glass"
            >
              {welcome.watching.answers.remove}
            </Button>
          ) : null}
        </div>
        <StatePill state={state} />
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
        {hasState ? (
          <Button onClick={chooseRemove} size="lg" variant="glass">
            {welcome.watching.answers.remove}
          </Button>
        ) : null}
      </div>
      <StatePill state={state} />
    </div>
  );
}
