import { UNAVAILABLE_MESSAGE } from '../copy';
import { type MarkingDeps, SETTLED } from './core';

/** What a refused command returns: its "nothing happened" value. */
const REFUSED: Readonly<Record<string, unknown>> = {
  markEpisodes: SETTLED,
  markNext: Promise.resolve(null),
  resume: Promise.resolve(false),
  setWait: Promise.resolve(false),
  snooze: Promise.resolve(false),
  stop: Promise.resolve(false),
  toggleEpisode: SETTLED,
  toggleScope: SETTLED,
};

/**
 * Wraps every command (all take the show first) so a show whose viewer
 * read failed (`SeriesBase.unavailable`) is refused: nothing writes against
 * a guessed state (a toggle could remove what is really there), and the
 * toast says why.
 */
export function refuseUnavailable<T extends object>(
  commands: T,
  deps: Pick<MarkingDeps, 'store' | 'toast'>,
): T {
  const blocked = (seriesId: number): boolean => {
    if (deps.store.getState().series[seriesId]?.view.unavailable !== true) {
      return false;
    }
    deps.toast({ title: UNAVAILABLE_MESSAGE, tone: 'error' });
    return true;
  };
  const guarded: Record<string, unknown> = {};
  for (const [name, command] of Object.entries(commands)) {
    guarded[name] = (seriesId: number, ...rest: unknown[]) =>
      blocked(seriesId)
        ? REFUSED[name]
        : (command as (...args: unknown[]) => unknown)(seriesId, ...rest);
  }
  return guarded as T;
}
