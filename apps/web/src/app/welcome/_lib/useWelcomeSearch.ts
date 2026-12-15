'use client';

import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { useCallback, useEffect, useState } from 'react';

import useOnline from '@/components/ui/error/useOnline';

import { suggestionsSearch } from '@/lib/welcome/suggestionsQuery';

import { readSuggestions, useRemember, useScope } from './TilesContext';

/** As Search's: an answer is asked 150 ms after the last key */
const DEBOUNCE_MS = 150;
/** Ghost posters only once an answer is this late, so a quick one never flashes them */
const STALL_MS = 250;

export type SearchState = Readonly<
  | { kind: 'idle' }
  | { kind: 'loading'; ghosts: boolean }
  | { kind: 'results'; items: ReadonlyArray<AppWelcomeTile> }
  | { kind: 'error' }
  | { kind: 'offline' }
>;

/**
 * A step's search: the same grid, filtered in place by the server's search
 * (titles and release year; public, kept by the CDN by its words), the
 * results shown once the member's states are layered on them.
 */
export default function useWelcomeSearch(query: string) {
  const q = query.trim();
  const { region } = useScope();
  const remember = useRemember();
  const online = useOnline();
  const [state, setState] = useState<SearchState>({ kind: 'idle' });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` re-runs it: Try again asks once more
  useEffect(() => {
    if (!q) {
      setState({ kind: 'idle' });
      return;
    }
    if (!online) {
      setState({ kind: 'offline' });
      return;
    }
    let live = true;
    const controller = new AbortController();
    setState((current) =>
      current.kind === 'loading' ? current : { ghosts: false, kind: 'loading' },
    );
    const stall = setTimeout(() => {
      if (live) {
        setState({ ghosts: true, kind: 'loading' });
      }
    }, DEBOUNCE_MS + STALL_MS);
    const ask = setTimeout(async () => {
      const answer = await readSuggestions(
        suggestionsSearch({ q, region }),
        controller.signal,
      );
      if (answer) {
        await remember(answer);
      }
      if (!live) {
        return;
      }
      clearTimeout(stall);
      if (answer) {
        setState({ items: answer.items, kind: 'results' });
      } else {
        setState({ kind: navigator.onLine ? 'error' : 'offline' });
      }
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      controller.abort();
      clearTimeout(ask);
      clearTimeout(stall);
    };
  }, [attempt, online, q, region, remember]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  return { retry, state };
}
