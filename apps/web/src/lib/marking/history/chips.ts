import type { EpisodeRef } from '@tvseri.es/schemas';
import { shortCode } from '@tvseri.es/schemas';
import {
  episodeNumberAt,
  episodeNumbersOf,
  episodePosition,
  isDone,
} from '@tvseri.es/utils';
import { episodeState, parseCode } from '@/lib/marking/progress';
import type { SeriesBase } from '@/lib/marking/types';

/**
 * The episode chip states: not watched (''), watched (`w`),
 * "I don't remember" (`nd`), Next up (`nx`), skipped (`sk`) and not aired yet
 * (`na`, drawn disabled).
 */
export type ChipState = '' | 'w' | 'nd' | 'nx' | 'sk' | 'na';

export type SheetChip = Readonly<{ ref: EpisodeRef; state: ChipState }>;

/** A season's or the show's state: done (`isDone`), partly watched or not started. */
export type SetState = 'w' | 'part' | '';

export const isWatchedChip = (state: ChipState) =>
  state === 'w' || state === 'nd';

const sameRef = (a: EpisodeRef | null, b: EpisodeRef) =>
  a !== null &&
  a.seasonNumber === b.seasonNumber &&
  a.episodeNumber === b.episodeNumber;

/** One episode's chip state; `next` is the show's Next up. */
function chipState(
  view: SeriesBase,
  ref: EpisodeRef,
  next: EpisodeRef | null,
  lastAired: number,
): ChipState {
  const state = episodeState(view, ref);
  if (state === 'watched') {
    return 'w';
  }
  if (state === 'unknown') {
    return 'nd';
  }
  if (state === 'skipped') {
    return 'sk';
  }
  if (ref.episodeNumber > lastAired) {
    return 'na';
  }
  return sameRef(next, ref) ? 'nx' : '';
}

/**
 * Every episode of a season as a chip, in order, from its first real number
 * (TMDB numbers some shows on across seasons): the announced count, or more
 * when the aired count or a watched record past the end says so. A record
 * below the first number (a made-up code) draws no chip.
 */
export function seasonChips(
  view: SeriesBase,
  seasonNumber: number,
  next: EpisodeRef | null,
): ReadonlyArray<SheetChip> {
  const season = view.seasons.find(
    (item) => item.seasonNumber === seasonNumber,
  );
  const aired = season?.airedEpisodeCount ?? 0;
  const recorded = Object.keys(view.watched)
    .map(parseCode)
    .filter((ref) => ref?.seasonNumber === seasonNumber)
    .reduce((max, ref) => Math.max(max, ref?.episodeNumber ?? 0), 0);
  const count = Math.max(
    season?.episodeCount ?? 0,
    aired,
    episodePosition(season ?? {}, recorded),
  );
  const lastAired = episodeNumberAt(season ?? {}, aired);
  return episodeNumbersOf(season ?? {}, count).map((episodeNumber) => {
    const ref = { episodeNumber, seasonNumber };
    return { ref, state: chipState(view, ref, next, lastAired) };
  });
}

export type Tally = Readonly<{
  /** Watched (any date) among the aired episodes. */
  watched: number;
  /** Aired episodes (skipped included: they count as not watched). */
  aired: number;
  /** `w` once done: one watched and nothing aired open, skips included. */
  state: SetState;
}>;

/** "9 of 10": a season's (or the show's) progress over its aired episodes. */
export function tally(chips: ReadonlyArray<SheetChip>): Tally {
  const aired = chips.filter((chip) => chip.state !== 'na');
  const watched = aired.filter((chip) => isWatchedChip(chip.state)).length;
  const skipped = aired.filter((chip) => chip.state === 'sk').length;
  const open = aired.length - watched - skipped;
  const state: SetState = isDone({ open, watched })
    ? 'w'
    : watched
      ? 'part'
      : '';
  return {
    aired: aired.length,
    state,
    watched,
  };
}

/**
 * The aired episodes among `chips` that aren't skipped: what a season's date
 * applies to (watched ones are re-dated; skipped ones stay skipped).
 */
export const airedRefs = (chips: ReadonlyArray<SheetChip>) =>
  chips
    .filter((chip) => chip.state !== 'na' && chip.state !== 'sk')
    .map((chip) => chip.ref);

/** "E05": the chip's label. */
export const chipLabel = (ref: EpisodeRef) => shortCode(ref.episodeNumber);
