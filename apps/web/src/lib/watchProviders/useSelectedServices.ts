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
 * The viewer's services with one-tap saving: the tile changes in the same
 * frame (`useOptimistic`), the action saves the whole list, and the toast
 * offers Undo ("Added Netflix"). A removal's toast waits for the save's
 * answer, as the API may keep the service (it syncs): then the one toast
 * says why it stays, never "Removed" first. Quick taps each send the list with
 * all of them; the tiles settle on the latest list the server took
 * (`createSaveLedger`), so a failed save next to a later successful one
 * shows what the server has. `undo: false` leaves out the "Added Netflix"
 * toast (Get started, where the chip itself says it); a failed save always
 * says so. A reorder (a drag or the Move menu) saves the same way without a
 * toast: the tile is where it was dropped, and dragging back undoes it. The
 * list settles on what the API kept: a connected service is never removed
 * by a save, so a removal it refused comes back, saying why.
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
        const result = await updateWatchProviders({
          watchProviders: [...list],
        }).catch(() => null);
        const ok = result?.ok === true;
        const kept = result?.ok ? result.data : undefined;
        if (!ok) {
          showToast({ title: SAVE_FAILED, tone: 'error' });
        } else if (
          action.type === 'remove' &&
          kept?.some((p) => p.id === action.provider.id)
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

  return { reorder, selected, toggle };
}
