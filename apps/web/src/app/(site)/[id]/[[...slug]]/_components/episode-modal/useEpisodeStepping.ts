'use client';

import type { EpisodeRef } from '@tvseri.es/schemas';
import { type RefObject, useCallback, useEffect, useRef } from 'react';

import { getTopLayer } from '@/components/ui/layer/topLayer';
import { codeOf } from '@/lib/marking/progress';
import { stepEpisode } from '@/lib/series/episodes/episodeSteps';
import type { ShowSummary } from '@/lib/series/showSummary';
import { prefetchEpisode } from '@/lib/series/useEpisodeData';
import { requestSeason } from '@/lib/series/useSeasonEpisodes';
import { openEpisode } from '../../_lib/urlState';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * Keys only while the modal is the top layer (not under the date picker), and
 * warms both neighbours (their season, credits and ratings) so a step never
 * waits.
 */
export default function useEpisodeStepping(
  show: Pick<ShowSummary, 'id' | 'seasons'>,
  current: EpisodeRef | null,
  isOpen: boolean,
  contentRef: RefObject<HTMLElement | null>,
) {
  // The episode the last step asked for, so two quick presses move two
  // episodes before React has rendered the first. Not read back from the
  // URL: Next writes each committed router state back to it, and under load
  // an older step's commit lands after a newer step's write. `pending` holds
  // the steps asked for but not shown yet: `current` passing through one of
  // them is the router catching up; reaching the last one settles the steps.
  // Any other episode (closed, Back, a link, an earlier step's episode
  // opened again after they settled) starts the steps from it again.
  const asked = useRef<EpisodeRef | null>(null);
  const pending = useRef(new Set<string>());
  // By episode, not object: the island hands a fresh object every render
  const shown = isOpen && current ? codeOf(current) : null;
  useEffect(() => {
    if (shown && pending.current.has(shown)) {
      if (asked.current && codeOf(asked.current) === shown) {
        asked.current = null;
        pending.current.clear();
      }
      return;
    }
    asked.current = null;
    pending.current.clear();
  }, [shown]);

  const step = useCallback(
    (direction: -1 | 1) => {
      const from = asked.current ?? current;
      const next = from && stepEpisode(show.seasons, from, direction);
      if (next) {
        asked.current = next;
        pending.current.add(codeOf(next));
        openEpisode(next);
      }
    },
    [current, show.seasons],
  );

  useEffect(() => {
    if (!current) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      const content = contentRef.current;
      if (
        (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        isTyping(event.target) ||
        !content ||
        !getTopLayer()?.contains(content)
      ) {
        return;
      }
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [contentRef, current, step]);

  useEffect(() => {
    if (!current) {
      return;
    }
    for (const direction of [-1, 1] as const) {
      const next = stepEpisode(show.seasons, current, direction);
      if (next) {
        requestSeason(show.id, next.seasonNumber);
        prefetchEpisode(show.id, next);
      }
    }
  }, [current, show.id, show.seasons]);

  return step;
}
