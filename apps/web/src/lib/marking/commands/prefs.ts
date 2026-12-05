import type { AiringBinge, WaitSeason } from '@tvseri.es/schemas';
import { waitToast } from '@/lib/series/bingeCopy';

import { neverAskMessage } from '../copy';
import type { Core } from './core';

/** The show's quiet prefs: Wait for the full season, Never for this show */
export function createPrefs({ actions, deps, run, view }: Core) {
  return {
    /**
     * "Never for this show" (with Undo); `value: false` is the sheet's quiet
     * "Ask again" (no toast).
     */
    setNeverAskBefore(seriesId: number, title: string, value = true) {
      const save = (neverAskBefore: boolean) =>
        run(seriesId, [{ kind: 'prefs', patch: { neverAskBefore } }], () =>
          actions.updateSeriesPrefs(seriesId, { neverAskBefore }),
        );
      if (!value) {
        void save(false);
        return;
      }
      deps.toast({
        action: {
          label: 'Undo',
          onClick: () => {
            void save(false);
          },
        },
        title: neverAskMessage(title),
      });
      void save(true);
    },

    /**
     * Wait for the full season (B), or stop waiting: the pref at once, the
     * toast with Undo when it starts (the server dates it with the same
     * binge day). Resolves whether the API took it.
     */
    setWait(
      seriesId: number,
      title: string,
      binge: AiringBinge,
      value: boolean,
    ): Promise<boolean> {
      const prior = view(seriesId)?.prefs?.waitSeason ?? null;
      const save = (waitSeason: WaitSeason | null) =>
        run(seriesId, [{ kind: 'prefs', patch: { waitSeason } }], () =>
          actions.updateSeriesPrefs(seriesId, {
            waitSeason: waitSeason?.season ?? null,
          }),
        );
      const done = save(
        value
          ? { at: deps.now(), season: binge.season, until: binge.date }
          : null,
      );
      if (value) {
        void done.then((ok) => {
          if (ok) {
            deps.toast({
              action: {
                label: 'Undo',
                onClick: () => {
                  void save(prior);
                },
              },
              title: waitToast(title, binge),
            });
          }
        });
      }
      return done;
    },
  };
}
