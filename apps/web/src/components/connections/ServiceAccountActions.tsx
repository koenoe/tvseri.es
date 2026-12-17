'use client';

import { useState, useTransition } from 'react';

import Checkbox from '@/components/ui/field/Checkbox';
import { showToast } from '@/components/ui/toast/showToast';
import {
  disconnectConnection,
  keepInServices,
} from '@/lib/connections/actions';
import { appErrorText } from '@/lib/connections/appState';
import { disconnectWords } from '@/lib/connections/cardWords';
import { appToggleId, oweAppFocus } from './appToggleId';
import DangerGroup from './pass/DangerGroup';
import { useConnectedService } from './ServiceContext';
import useConfirm from './useConfirm';

/**
 * Disconnect, behind the same confirm row as Plex's. A connected service is
 * always one of the member's services, so the row offers to take it out of
 * Your services too: ticked when the service signed out (a cancelled
 * subscription, most likely), not while it syncs. Undo puts it back in its
 * place; a disconnect itself can't be undone.
 */
export default function ServiceAccountActions({
  onDisconnected,
  signedOut,
}: Readonly<{
  onDisconnected: () => void;
  /** The service signed the session out */
  signedOut: boolean;
}>) {
  const { id, name } = useConnectedService();
  const { ask, asking, cancel, close, trigger } = useConfirm<'disconnect'>();
  const [pending, startTransition] = useTransition();
  const [alsoRemove, setAlsoRemove] = useState(signedOut);
  const words = disconnectWords(name);
  // Each ask starts from the service's state, not the last answer
  const askDisconnect = () => {
    setAlsoRemove(signedOut);
    ask('disconnect');
  };
  const disconnectTrigger = trigger('disconnect');
  const undoRemove = async (at: number) => {
    const result = await keepInServices(id, at);
    if (!result.ok) {
      showToast({ title: appErrorText(name)[result.error], tone: 'error' });
    }
  };
  const disconnect = () =>
    startTransition(async () => {
      const result = await disconnectConnection(id, alsoRemove);
      if (!result.ok) {
        showToast({ title: appErrorText(name)[result.error], tone: 'error' });
        return;
      }
      // the card goes back to connecting: its actions leave. The pass's
      // head holds focus until the refresh draws the service as a row,
      // whose button takes it then
      close({ id: appToggleId(id) });
      oweAppFocus(id);
      onDisconnected();
      const { removedAt } = result.data;
      showToast(
        removedAt === null
          ? { title: words.disconnected }
          : {
              action: {
                label: words.undo,
                onClick: () => undoRemove(removedAt),
              },
              title: words.removed,
            },
      );
    });
  const choice = (
    <Checkbox checked={alsoRemove} onChange={setAlsoRemove}>
      {words.alsoRemove}
    </Checkbox>
  );
  const confirm =
    asking === 'disconnect'
      ? {
          choice,
          label: words.confirm,
          onCancel: cancel,
          onConfirm: disconnect,
          pending,
        }
      : null;
  return (
    <DangerGroup
      confirm={confirm}
      label={words.label}
      line={words.warning}
      onPress={askDisconnect}
      ref={disconnectTrigger}
    />
  );
}
