'use client';

import type { EpisodeRef } from '@tvseri.es/schemas';
import { type RefObject, useCallback, useEffect, useRef } from 'react';

import { getTopLayer } from '@/components/ui/layer/topLayer';
import { codeOf } from '@/lib/marking/progress';
import { prefetchEpisode } from '@/lib/series/useEpisodeData';
import { requestSeason } from '@/lib/series/useSeasonEpisodes';
import type { ShowSummary } from '../../_lib/show';
import { openEpisode } from '../../_lib/urlState';
import { stepEpisode } from './episodeSteps';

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
  // an older step's commit lands after a newer step's write. `current` only
  // passes through episodes these steps asked for; any other (closed, Back,
  // a link) starts the steps from it again.
  const asked = useRef<EpisodeRef | null>(null);
  const trail = useRef(new Set<string>());
  useEffect(() => {
    if (!isOpen || !current || !trail.current.has(codeOf(current))) {
      asked.current = null;
      trail.current.clear();
    }
  }, [current, isOpen]);

  const step = useCallback(
    (direction: -1 | 1) => {
      const from = asked.current ?? current;
      const next = from && stepEpisode(show.seasons, from, direction);
      if (next) {
        asked.current = next;
        trail.current.add(codeOf(next));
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
