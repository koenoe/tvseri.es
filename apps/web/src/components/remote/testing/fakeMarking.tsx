'use client';

import {
  type AiringBinge,
  episodeCode,
  type WaitSeason,
} from '@tvseri.es/schemas';
import { SNOOZE_MS } from '@tvseri.es/utils';
import { useMemo, useState } from 'react';
import { eyeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { showToast } from '@/components/ui/toast/showToast';
import {
  markedMessage,
  snoozedMessage,
  stoppedMessage,
} from '@/lib/marking/copy';
import { waitToast } from '@/lib/series/bingeCopy';

import type { RemoteMarking, UseRemoteMarking } from '../marking';
import type { EpisodeRef, ListStatus, MarkingList } from '../types';

type FakeConfig = Readonly<{
  /** Milliseconds each request takes. */
  delayMs?: () => number;
  /** The last aired episode of `nextEpisode`'s season: marking it ends the run. */
  lastEpisode: number;
  nextEpisode: EpisodeRef | null;
  /** The last regular watch, the place a stop keeps (null: nothing watched) */
  keep?: string | null;
  /** The series is over: caught up reads Finished, not Up to date */
  over?: boolean;
  /** Called by Q: a stop (`true`) or Watching again */
  onStop?: (value: boolean) => void;
  /** Called by S: a snooze (`true`) or Back to watching */
  onSnooze?: (value: boolean) => void;
  /** Stopped at first (the Stopped shelf's tile, a stopped show's page) */
  stopped?: boolean;
  /** Snoozed at first, until then (the Snoozed shelf's tile) */
  snoozedUntil?: number;
  status: ListStatus | null;
  /** The stored wait for the full season (none by default) */
  waitSeason?: WaitSeason | null;
}>;

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const LIST_KEY = {
  favorites: 'isFavorited',
  watchlist: 'isWatchlisted',
} as const;

const NOT_PENDING = { favorites: false, watchlist: false } as const;
const OFF: ListStatus = { isFavorited: false, isWatchlisted: false };

const markedIcon = <Icon active glyph={eyeGlyph} size={16} />;

/**
 * An in-memory adapter for the style guide and the tests (no store, no
 * actions): optimistic like the core, with the core's toast copy. Returns a
 * module-level hook for `RemoteMarkingProvider`. State lives in the open
 * Remote, so a fake starts over when the Remote reopens; good enough to show
 * every state.
 */
export function createFakeMarking(config: FakeConfig): UseRemoteMarking {
  let nextEpisode = config.nextEpisode;
  let status = config.status;
  let waitSeason = config.waitSeason ?? null;
  let stopped = config.stopped ?? false;
  let stoppedAt = stopped ? { at: Date.now(), code: config.keep ?? '' } : null;
  let snoozedUntil = config.snoozedUntil ?? null;
  const delay = () => wait(config.delayMs?.() ?? 0);

  // biome-ignore lint/correctness/noComponentHookFactories: a fake is created outside render (the style guide at module scope, tests per case), so its hook identity is stable
  return function useFakeMarking() {
    const [next, setNext] = useState(nextEpisode);
    const [lists, setLists] = useState(status);
    const [listPending, setListPending] =
      useState<Readonly<Record<MarkingList, boolean>>>(NOT_PENDING);
    const [stored, setStored] = useState(waitSeason);
    const [waitPending, setWaitPending] = useState(false);
    const [stopState, setStopState] = useState({
      snoozedUntil,
      stopped,
      stoppedAt,
    });
    const [stopPending, setStopPending] = useState(false);

    return useMemo<RemoteMarking>(
      () => ({
        caughtUp:
          next === null ? (config.over ? 'finished' : 'up-to-date') : null,
        listPending,
        markNext: async () => {
          if (!next) {
            return null;
          }
          await delay();
          nextEpisode =
            next.episodeNumber < config.lastEpisode
              ? { ...next, episodeNumber: next.episodeNumber + 1 }
              : null;
          setNext(nextEpisode);
          showToast({
            action: {
              label: 'Undo',
              onClick: () => {
                nextEpisode = next;
              },
            },
            icon: markedIcon,
            id: 'marking',
            title: markedMessage({ what: episodeCode(next), when: 'Just now' }),
          });
          return next;
        },
        nextEpisode: next,
        setSnoozed: (title: string, value: boolean) => {
          // a snooze replaces a stop, as the API's `paused` holds one answer
          stopped = false;
          snoozedUntil = value ? Date.now() + SNOOZE_MS : null;
          setStopState({ snoozedUntil, stopped, stoppedAt });
          setStopPending(true);
          void delay().then(() => setStopPending(false));
          config.onSnooze?.(value);
          if (snoozedUntil !== null) {
            showToast({
              action: { label: 'Undo', onClick: () => {} },
              id: 'marking',
              title: snoozedMessage(title, snoozedUntil),
            });
          }
        },
        setStopped: (title: string, value: boolean) => {
          stopped = value;
          // a stop or Back to watching ends a snooze
          snoozedUntil = null;
          const keep = config.keep ?? null;
          if (value && keep && stoppedAt?.code !== keep) {
            stoppedAt = { at: Date.now(), code: keep };
          }
          setStopState({ snoozedUntil, stopped, stoppedAt });
          setStopPending(true);
          void delay().then(() => setStopPending(false));
          config.onStop?.(value);
          if (value) {
            showToast({
              action: { label: 'Undo', onClick: () => {} },
              id: 'marking',
              title: stoppedMessage(title, keep),
            });
          }
        },
        setWait: (binge: AiringBinge, title: string, value: boolean) => {
          waitSeason = value
            ? { at: Date.now(), season: binge.season, until: binge.date }
            : null;
          setStored(waitSeason);
          setWaitPending(true);
          void delay().then(() => setWaitPending(false));
          if (value) {
            showToast({
              action: { label: 'Undo', onClick: () => {} },
              id: 'marking',
              title: waitToast(title, binge),
            });
          }
        },
        status: lists,
        stop: {
          keep: config.keep ?? null,
          pending: stopPending,
          place: stopState.stopped ? stopState.stoppedAt : null,
          snoozedUntil: stopState.snoozedUntil,
          stopped: stopState.stopped,
          unavailable: false,
        },
        toggleList: (list: MarkingList) => {
          const current = lists ?? OFF;
          status = { ...current, [LIST_KEY[list]]: !current[LIST_KEY[list]] };
          setLists(status);
          setListPending((pending) => ({ ...pending, [list]: true }));
          void delay().then(() =>
            setListPending((pending) => ({ ...pending, [list]: false })),
          );
        },
        wait: { pending: waitPending, stored, unavailable: false },
      }),
      [listPending, lists, next, stopPending, stopState, stored, waitPending],
    );
  };
}
