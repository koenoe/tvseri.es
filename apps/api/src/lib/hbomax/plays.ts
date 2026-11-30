/**
 * HBO Max's markers as plays: one marker per video, its last playhead and
 * when it was reported. Only the last play survives, so a rewatch moves the
 * date (the write path keeps the date it stored first).
 */

export type Marker = Readonly<{
  /** Epoch ms of the last report */
  created: number;
  /** The marker's urn (`urn:hbo:episode:<id>`): the review list's key */
  key: string;
  /** Seconds */
  position: number;
  /** Seconds; 0 when unknown */
  runtime: number;
  videoId: string;
}>;

export type Play = Readonly<{
  /** False for an import's shared timestamp: written as "I don't remember" */
  dateKnown: boolean;
  finished: boolean;
  key: string;
  videoId: string;
  /** Epoch ms: the marker's date, also for an import (it orders the history) */
  watchedAt: number;
}>;

/** Shorter starts are autoplayed previews or a slip of the remote */
const MIN_PLAYED_SECONDS = 60;

/**
 * The credits: HBO's own `completed` stays false even at 97 %, and Big
 * Little Lies stops 150–190 s before the end at 91–94 %
 */
const CREDITS_SECONDS = 300;
const FINISHED_SHARE = 0.95;

/**
 * As many titles sharing one timestamp to the millisecond is a bulk import
 * into the markers store (16 on 2 Sep 2022 in the research), not a viewing
 */
const IMPORT_TITLES = 5;

const isFinished = ({ position, runtime }: Marker) =>
  runtime > 0 &&
  (runtime - position <= CREDITS_SECONDS ||
    position / runtime >= FINISHED_SHARE);

/** Newest first; the ties by key, so a page holds the same plays each read */
const newestFirst = (a: Play, b: Play) =>
  b.watchedAt - a.watchedAt || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/**
 * Plays worth reading, newest first. An import's plays count only when
 * finished, without their date: an unfinished one says nothing about when.
 */
export const playsOf = (markers: ReadonlyArray<Marker>): Play[] => {
  // Counted before previews go: an import holds starts as well
  const shared = new Map<number, number>();
  for (const { created } of markers) {
    shared.set(created, (shared.get(created) ?? 0) + 1);
  }
  return markers
    .flatMap((marker): Play[] => {
      if (marker.position < MIN_PLAYED_SECONDS) {
        return [];
      }
      const finished = isFinished(marker);
      const dateKnown = (shared.get(marker.created) ?? 0) < IMPORT_TITLES;
      if (!dateKnown && !finished) {
        return [];
      }
      return [
        {
          dateKnown,
          finished,
          key: marker.key,
          videoId: marker.videoId,
          watchedAt: marker.created,
        },
      ];
    })
    .sort(newestFirst);
};
