import { type EpisodeRef, serviceOfSource } from '@tvseri.es/schemas';
import { settled } from '@/lib/actions/settled';
import { sourceName } from '@/lib/watchSource/look';

import { noTitleToRememberMessage, notThisShowMessage } from '../copy';
import { codeOf } from '../progress';
import type { ToastInput } from '../toasts';
import type { SeriesBase } from '../types';
import type { Core } from './core';

/**
 * Not this show, for the toast of an unmark: offered when the episodes
 * it unmarked (`unmarked`, as `prior` had them) came from a sync. It
 * remembers that the service's titles matched to the show aren't it,
 * then the toast says so in place, with Undo to forget it again; a show
 * no title of the service is known for says that, quietly.
 */
export const notThisShowOffer =
  ({ actions, deps, failureToast }: Core) =>
  (
    seriesId: number,
    prior: SeriesBase,
    unmarked: ReadonlyArray<EpisodeRef>,
  ): ToastInput['secondaryAction'] => {
    const service = unmarked
      .map((ref) => prior.watched[codeOf(ref)]?.source)
      .map((source) => (source ? serviceOfSource(source) : null))
      .find((found) => found !== null);
    if (!service) {
      return undefined;
    }
    const name = sourceName(`${service}-sync`);
    const remember = async () => {
      const result = await settled(() =>
        actions.rememberNotThisShow({ seriesId, service }),
      );
      if (!result.ok) {
        if (result.error === 'not-found') {
          deps.toast({ title: noTitleToRememberMessage(name) });
        } else {
          failureToast(result);
        }
        return;
      }
      const { items, show } = result.data;
      const first = items[0];
      if (!first) {
        return;
      }
      const forget = () => {
        for (const item of items) {
          void settled(() =>
            actions.forgetNotThisShow({ seriesId, service, title: item.title }),
          ).then((answer) => {
            if (!answer.ok) {
              failureToast(answer);
            }
          });
        }
      };
      deps.toast({
        action: { label: 'Undo', onClick: forget },
        title: notThisShowMessage(name, first.serviceTitle, show),
      });
    };
    return {
      label: 'Wrong series',
      onClick: () => {
        void remember();
      },
      stays: true,
    };
  };
