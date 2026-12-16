import type {
  AiringBinge,
  EpisodeRef,
  StoppedAt,
  WaitSeason,
} from '@tvseri.es/schemas';
import { episodeCode, parseEpisodeCode } from '@tvseri.es/schemas';
import { movedFrom, SNOOZE_MS } from '@tvseri.es/utils';
import { formatMonthDay, formatMonthDayYear } from '@/lib/format/calendarDay';
import { formatMonthYear } from '@/lib/format/date';
import type { EstimateNote } from '@/lib/format/returnEstimate';
import type { ListStatus } from '@/lib/marking/types';
import { backText, waitOffer } from '@/lib/series/bingeCopy';
import type { NextToAir, RemoteEpisode } from './types';

/** The Remote's key model, pure. */

function airNote(next: NextToAir): string {
  if (!next.airDate) {
    return `Season ${next.seasonNumber} has no date yet`;
  }
  const date = formatMonthDayYear(`${next.airDate}T00:00:00Z`);
  return `${episodeCode(next)} airs ${date}`;
}

type BigKeyModel = Readonly<{
  disabled: boolean;
  /** The episode a press marks (the pending one while marking). */
  episode: EpisodeRef | null;
  label: string;
  /** “S03E05 · Children”, or the reason when disabled. */
  meta: string;
  pending: boolean;
  still: string | null;
  /**
   * All caught up on a renewed show with no date: “S04 · probably 2027”, a
   * line of its own beside the confidence meter (the reason the key is off)
   */
  estimate?: EstimateNote;
}>;

export type BigKeyInput = Readonly<{
  episodes: ReadonlyArray<RemoteEpisode>;
  /** The viewer finished a show that is over: "Finished", not "All caught up" */
  finished?: boolean;
  hasAired: boolean;
  /** Next up; null: nothing left; undefined: not known yet (an unseeded tile). */
  nextEpisode: EpisodeRef | null | undefined;
  nextToAir?: NextToAir | null;
  /** The show page's next season without a date: when it is probably back */
  nextSeason?: EstimateNote;
  /**
   * The episode being marked (the key keeps naming it until the request
   * ends), or 'next' when it isn't known yet.
   */
  pending?: EpisodeRef | 'next' | null;
  /**
   * Next up is on its way (signed in: the Remote seeds an unseeded show as
   * it opens). The key waits, so a press always marks an episode it names.
   */
  resolving?: boolean;
}>;

const LABEL = 'Watched next episode';

const sameEpisode = (a: EpisodeRef) => (b: EpisodeRef) =>
  a.seasonNumber === b.seasonNumber && a.episodeNumber === b.episodeNumber;

function episodeKey(
  episode: EpisodeRef,
  episodes: ReadonlyArray<RemoteEpisode>,
  pending: boolean,
): BigKeyModel {
  const known = episodes.find(sameEpisode(episode));
  const code = episodeCode(episode);
  return {
    disabled: false,
    episode,
    label: pending ? `Marking ${code}…` : LABEL,
    meta: known ? `${code} · ${known.title}` : code,
    pending,
    still: known?.still ?? null,
  };
}

export function bigKey({
  episodes,
  finished = false,
  hasAired,
  nextEpisode,
  nextSeason,
  nextToAir,
  pending,
  resolving = false,
}: BigKeyInput): BigKeyModel {
  if (pending && pending !== 'next') {
    return episodeKey(pending, episodes, true);
  }
  if (!pending && resolving && hasAired && nextEpisode === undefined) {
    // one rule wherever it opens: no press until it names the episode
    return {
      disabled: true,
      episode: null,
      label: LABEL,
      meta: '',
      pending: true,
      still: null,
    };
  }
  if (pending === 'next' || (hasAired && nextEpisode === undefined)) {
    // signed out (a press asks to sign in), or a mark already sent unseeded
    return {
      disabled: false,
      episode: null,
      label: pending ? 'Marking…' : LABEL,
      meta: '',
      pending: Boolean(pending),
      still: null,
    };
  }
  if (!hasAired || !nextEpisode) {
    const reason = !hasAired
      ? 'Not aired yet'
      : finished
        ? 'Finished'
        : 'All caught up';
    if (nextSeason && hasAired && !finished) {
      return {
        disabled: true,
        episode: null,
        estimate: nextSeason,
        label: LABEL,
        meta: reason,
        pending: false,
        still: null,
      };
    }
    return {
      disabled: true,
      episode: null,
      label: LABEL,
      meta: nextToAir ? `${reason} · ${airNote(nextToAir)}` : reason,
      pending: false,
      still: null,
    };
  }
  return episodeKey(nextEpisode, episodes, false);
}

type SmallKeyId = 'favorites' | 'history' | 'watchlist';

export type SmallKeyModel = Readonly<{
  /** Toggles only: latched when true (`menuitemcheckbox`, `aria-checked`). */
  checked?: boolean;
  id: SmallKeyId;
  label: string;
  shortcut: string;
}>;

const HISTORY: SmallKeyModel = {
  id: 'history',
  label: 'Edit watch history',
  shortcut: 'E',
};

/**
 * The small keys, in focus order, the same on the show page and every tile.
 * Snooze and Stopped are the This series section's S and Q. The toggles flip
 * their label.
 */
export function smallKeys(
  status: ListStatus | null,
): ReadonlyArray<SmallKeyModel> {
  const isFavorited = status?.isFavorited ?? false;
  const isWatchlisted = status?.isWatchlisted ?? false;
  return [
    HISTORY,
    {
      checked: isFavorited,
      id: 'favorites',
      label: isFavorited ? 'Remove from favourites' : 'Add to favourites',
      shortcut: 'F',
    },
    {
      checked: isWatchlisted,
      id: 'watchlist',
      label: isWatchlisted ? 'Remove from watchlist' : 'Add to watchlist',
      shortcut: 'W',
    },
  ];
}

type WaitKeyModel = Readonly<{
  checked: boolean;
  disabled: boolean;
  label: string;
  /** The reason under the label */
  meta: string;
}>;

export type WaitKeyInput = Readonly<{
  /** The season to wait out; undefined while it loads (the slot is kept) */
  binge: AiringBinge | undefined;
  /** The wait while it holds (`waitingIn`) */
  waiting: WaitSeason | null;
  /** The write is on its way: the ring, "Saving…" */
  pending: boolean;
  /** The show is stopped: it waits for nothing, so B is off until Watching again */
  stopped?: boolean;
  /**
   * `loading`: the binge day or the viewer's prefs are on their way
   * ("Checking…"); `unavailable`: the prefs didn't load (quiet, disabled);
   * signed out a press asks to sign in
   */
  state: 'loading' | 'ready' | 'signed-out' | 'unavailable';
}>;

const WAIT = 'Wait to binge';
const WAITING = 'Waiting to binge';

/**
 * B in the Remote's Season section: "Wait to binge" with the day all of the
 * season is out, latched "Waiting to binge" with the day it is back. Disabled while the binge day or the prefs load, and when the
 * prefs didn't load.
 */
export function waitKey({
  binge,
  waiting,
  pending,
  state,
  stopped = false,
}: WaitKeyInput): WaitKeyModel {
  if (!binge || state === 'loading') {
    return { checked: false, disabled: true, label: WAIT, meta: 'Checking…' };
  }
  if (stopped) {
    return {
      checked: false,
      disabled: true,
      label: WAIT,
      meta: STOPPED_META,
    };
  }
  if (state === 'unavailable') {
    return {
      checked: false,
      disabled: true,
      label: WAIT,
      meta: UNAVAILABLE_META,
    };
  }
  const checked = waiting !== null;
  const meta = pending
    ? 'Saving…'
    : waiting
      ? backText(binge, movedFrom(waiting, binge.date))
      : state === 'signed-out'
        ? `${waitOffer(binge)} · sign in to wait`
        : waitOffer(binge);
  return { checked, disabled: false, label: checked ? WAITING : WAIT, meta };
}

/** The prefs didn't load: B says so quietly, as the page's controls do */
const UNAVAILABLE_META = 'Your progress didn’t load';

/** B and S are off on a stopped series: it waits for nothing */
const STOPPED_META = 'You stopped this series';

/** Why Stop and Snooze are off before the first episode */
const NOTHING_WATCHED = 'Nothing watched yet';

/** A key of the This series section: Q (stop) or S (snooze) */
type StopKeyModel = Readonly<{
  disabled: boolean;
  label: string;
  /**
   * Latched (Watching again, Back to watching): the key's fill and a filled
   * icon, as F and B, though the key stays a plain menuitem: its label is
   * the action
   */
  latched: boolean;
  /** The line under the label: the place it keeps, where it stopped, the day it is back */
  meta: string;
}>;

/** What Q and S read: the same series, one `paused` answer between them */
export type StopKeyInput = Readonly<{
  /** The viewer finished a show that is over: nothing left to stop */
  finished: boolean;
  /** The place a stop keeps: the last regular watch; null with none */
  keep: string | null;
  /** Next up; null: caught up ("Not continuing after S02") */
  nextEpisode: EpisodeRef | null | undefined;
  /** This key's write is on its way: "Saving…" */
  pending: boolean;
  /** Where it stopped, while it is */
  place: StoppedAt | null;
  /** As `waitKey`'s: the prefs load, didn't load, or are known */
  state: 'loading' | 'ready' | 'unavailable';
  stopped: boolean;
  /** When the snooze runs out, while the show is snoozed (`isSnoozed`) */
  snoozedUntil?: number | null;
}>;

const STOP = 'Stopped watching';
const RESUME = 'Watching again';
const SNOOZE = 'Snooze';
/** A snoozed series' S: its answer, as Watching again is a stop's */
const UNSNOOZE = 'Back to watching';

/** "Back Mar 4": the day a snooze runs out */
const backOn = (until: number) => `Back ${formatMonthDay(until)}`;

/**
 * "S02E03 · Dec 2026": where and when a series stopped, unbroken, so a
 * half-width key wraps before it, never at the dot
 */
const stopPlace = (place: StoppedAt) =>
  `${place.code} · ${formatMonthYear(place.at)}`.replaceAll(' ', '\u00a0');

/** "S02": a season as the codes write it */
const seasonOf = (code: string) =>
  `S${String(parseEpisodeCode(code)?.seasonNumber ?? 0).padStart(2, '0')}`;

/** The rules both keys share: the prefs' state, then the latched answer */
const offKey =
  (label: string) =>
  (meta: string): StopKeyModel => ({
    disabled: true,
    label,
    latched: false,
    meta,
  });

/**
 * Q in the Remote's This series section: "Stopped watching" with the place
 * it keeps, latched "Watching again" with where and when it stopped. A
 * snoozed series may stop too (the stop replaces the snooze). Off with its
 * reason before anything is watched or with nothing left; a caught-up
 * series on its way back may stop ("Not continuing after S02"). It keeps
 * its slot while the prefs load ("Checking…").
 */
export function stopKey({
  finished,
  keep,
  nextEpisode,
  pending,
  place,
  state,
  stopped,
}: StopKeyInput): StopKeyModel {
  const off = offKey(STOP);
  if (state === 'loading') return off('Checking…');
  if (state === 'unavailable') return off(UNAVAILABLE_META);
  const label = stopped ? RESUME : STOP;
  if (pending) {
    return { disabled: false, label, latched: stopped, meta: 'Saving…' };
  }
  if (stopped) {
    return {
      disabled: false,
      label,
      latched: true,
      meta: place ? `Stopped at ${stopPlace(place)}` : 'Stopped',
    };
  }
  if (!keep) return off(NOTHING_WATCHED);
  if (nextEpisode === null) {
    return finished
      ? off('Finished: nothing left to stop')
      : {
          disabled: false,
          label,
          latched: false,
          meta: `Not continuing after ${seasonOf(keep)}`,
        };
  }
  return {
    disabled: false,
    label,
    latched: false,
    meta: `Keeps your place at ${keep}`,
  };
}

/**
 * S beside Q: "Snooze" with the day it would be back (`SNOOZE_MS` from
 * `now`, as the API dates it), latched "Back to watching" with the day it
 * is. Only a series in progress snoozes (it stays on Watching, under its
 * Snoozed filter): off before anything is watched, when caught up, and on a
 * stopped series, as B is. A snoozed series can always come back.
 */
export function snoozeKey({
  finished,
  keep,
  nextEpisode,
  now,
  pending,
  snoozedUntil = null,
  state,
  stopped,
}: StopKeyInput & Readonly<{ now: number }>): StopKeyModel {
  const off = offKey(SNOOZE);
  if (state === 'loading') return off('Checking…');
  if (state === 'unavailable') return off(UNAVAILABLE_META);
  const snoozed = !stopped && snoozedUntil !== null;
  const label = snoozed ? UNSNOOZE : SNOOZE;
  if (pending) {
    return { disabled: false, label, latched: snoozed, meta: 'Saving…' };
  }
  if (snoozed) {
    return {
      disabled: false,
      label,
      latched: true,
      meta: backOn(snoozedUntil),
    };
  }
  const reason = snoozeOffReason({ finished, keep, nextEpisode, stopped });
  if (reason) return off(reason);
  return {
    disabled: false,
    label,
    latched: false,
    meta: backOn(now + SNOOZE_MS),
  };
}

/**
 * Why S is off on a series that isn't snoozed, null when it may snooze:
 * shared with the app's answer (`viewerParts`), which words S the same way
 */
export function snoozeOffReason({
  finished,
  keep,
  nextEpisode,
  stopped,
}: Pick<StopKeyInput, 'finished' | 'keep' | 'nextEpisode' | 'stopped'>):
  | string
  | null {
  if (stopped) return STOPPED_META;
  if (!keep) return NOTHING_WATCHED;
  if (nextEpisode === null) {
    return finished ? 'Finished: nothing left to snooze' : 'All caught up';
  }
  return null;
}
