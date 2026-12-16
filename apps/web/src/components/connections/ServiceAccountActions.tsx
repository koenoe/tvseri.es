'use client';

import { AnimatePresence } from 'motion/react';
import { useState, useTransition } from 'react';

import Button from '@/components/ui/button/Button';
import Checkbox from '@/components/ui/field/Checkbox';
import { closeGlyph } from '@/components/ui/icon/glyphs';
import { showToast } from '@/components/ui/toast/showToast';
import {
  disconnectConnection,
  keepInServices,
} from '@/lib/connections/actions';
import { DANGER_BUTTON, MD_BUTTON } from '@/lib/connections/appButtons';
import { appErrorText } from '@/lib/connections/appState';
import { appToggleId } from './AppsAccordion';
import ConfirmRow from './ConfirmRow';
import { useConnectedService } from './ServiceContext';
import useConfirm from './useConfirm';

const DANGER_CLASSES = `${DANGER_BUTTON} ${MD_BUTTON}`;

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
  const confirm = `Disconnect ${name}`;
  const warning = `Your ${name} history stops syncing here. What’s already marked stays.`;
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
      // the card goes back to connecting: its actions leave
      close({ id: appToggleId(id) });
      onDisconnected();
      const { removedAt } = result.data;
      showToast(
        removedAt === null
          ? { title: `${name} disconnected: nothing more syncs` }
          : {
              action: { label: 'Undo', onClick: () => undoRemove(removedAt) },
              title: `${name} disconnected and removed from Your services`,
            },
      );
    });
  const choice = (
    <Checkbox checked={alsoRemove} onChange={setAlsoRemove}>
      {`Also remove ${name} from Your services`}
    </Checkbox>
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          className={DANGER_CLASSES}
          icon={closeGlyph}
          onClick={askDisconnect}
          ref={disconnectTrigger}
          variant="tonal"
        >
          Disconnect
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {asking === 'disconnect' ? (
          <ConfirmRow
            choice={choice}
            confirm={confirm}
            key="disconnect"
            onCancel={cancel}
            onConfirm={disconnect}
            pending={pending}
            tone="danger"
          >
            {warning}
          </ConfirmRow>
        ) : null}
      </AnimatePresence>
    </>
  );
}
