'use client';

import type { WatchProvider } from '@tvseri.es/schemas';
import {
  useCallback,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from 'react';

import { showToast } from '@/components/ui/toast/showToast';
import { SAVE_FAILED } from '@/lib/actions/saveFailed';
import { updateWatchProviders } from './actions';
import { holdsService } from './sameService';
import { createSaveLedger } from './saveLedger';
import { serviceName } from './serviceName';
import {
  servicesReducer,
  type ToggleAction,
  toggleAction,
  type WatchProviderAction,
} from './servicesReducer';

const inverse = (action: ToggleAction): ToggleAction => ({
  provider: action.provider,
  type: action.type === 'add' ? 'remove' : 'add',
});

const titleOf = ({ provider, type }: ToggleAction) =>
  `${type === 'add' ? 'Added' : 'Removed'} ${serviceName(provider)}`;

/** A removal the API kept back: the service is connected */
const keptTitle = (provider: WatchProvider) =>
  `${serviceName(provider)} syncs, so it stays. Disconnect it in Connected apps to remove it.`;

/**
 * A removal's toast waits for the save's answer, as the API may keep the
 * service (it syncs): then the one toast says why it stays, never "Removed"
 * first. Quick taps each send the list with all of them; the tiles settle on
 * the latest list the server took (`createSaveLedger`), so a failed save next
 * to a later successful one shows what the server has. `undo: false` leaves out
 * the "Added Netflix" toast (the welcome, where the tile itself says it); a
 * failed save always says so. A reorder saves without a toast: the tile is
 * where it was dropped, and dragging back undoes it.
 */
export function useSelectedServices(
  initial: ReadonlyArray<WatchProvider>,
  { undo = true }: Readonly<{ undo?: boolean }> = {},
) {
  const [ledger] = useState(() => createSaveLedger(initial));
  const [committed, setCommitted] = useState(initial);
  const [selected, applyOptimistic] = useOptimistic(committed, servicesReducer);
  const [, startSaving] = useTransition();
  // the latest change's number: a removal's toast that answers after a newer
  // tap would replace that tap's toast
  const latest = useRef(0);

  const apply = useCallback(
    (action: WatchProviderAction, toastFor: ToggleAction | null) => {
      const { seq, value: list } = ledger.want((wanted) =>
        servicesReducer(wanted, action),
      );
      latest.current = seq;
      const offerUndo =
        toastFor && undo
          ? () =>
              showToast({
                action: {
                  label: 'Undo',
                  onClick: () => apply(inverse(toastFor), null),
                },
                title: titleOf(toastFor),
              })
          : null;
      const waits = action.type === 'remove';
      startSaving(async () => {
        applyOptimistic(action);
        // A thrown action (offline, a server error) is a failed save too:
        // the ledger must still settle it
        // Ids alone: the API names each service from TMDB
        const result = await updateWatchProviders({
          watchProviders: list.map(({ id }) => ({ id })),
        }).catch(() => null);
        const ok = result?.ok === true;
        const kept = result?.ok ? result.data : undefined;
        if (!ok) {
          showToast({ title: SAVE_FAILED, tone: 'error' });
        } else if (
          action.type === 'remove' &&
          kept &&
          holdsService(kept)(action.provider)
        ) {
          showToast({ title: keptTitle(action.provider) });
        } else if (waits && seq === latest.current) {
          offerUndo?.();
        }
        setCommitted(ledger.settle(seq, ok, kept));
      });
      if (!waits) {
        offerUndo?.();
      }
    },
    [applyOptimistic, ledger, undo],
  );

  const toggle = useCallback(
    (provider: WatchProvider) => {
      const action = toggleAction(ledger.wanted, provider);
      apply(action, action);
    },
    [apply, ledger],
  );

  /** The services in this order (ids); the order they're in: nothing */
  const reorder = useCallback(
    (order: ReadonlyArray<number>) => {
      const action = { order, type: 'reorder' } as const;
      if (servicesReducer(ledger.wanted, action) !== ledger.wanted) {
        apply(action, null);
      }
    },
    [apply, ledger],
  );

  return { committed, reorder, selected, toggle };
}
