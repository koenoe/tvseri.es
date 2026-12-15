'use client';

import type { Passkey, Passkeys } from '@tvseri.es/schemas';
import { useRef, useState, useTransition } from 'react';

import Button from '@/components/ui/button/Button';
import {
  Dialog,
  DialogClose,
  DialogFooter,
} from '@/components/ui/dialog/Dialog';
import { showToast } from '@/components/ui/toast/showToast';
import { settled } from '@/lib/actions/settled';
import { DANGER_FILLED_BUTTON } from '@/lib/connections/appButtons';
import { removePasskey } from '@/lib/passkeys/actions';
import { PASSKEY_DONE, passkeyErrorText } from '@/lib/passkeys/passkeyCopy';

const DESCRIPTION =
  'You won’t be able to sign in with it any more. Your device keeps it until you delete it there too.';

/**
 * Remove's confirm. A passkey already gone (removed on another device)
 * leaves the list too, as the removal wanted.
 */
export default function RemovePasskeyDialog({
  onOpenChange,
  onRemoved,
  open,
  passkey,
  restoreFocus,
}: Readonly<{
  onOpenChange: (open: boolean) => void;
  /** The list the removal answered; null when it was gone already */
  onRemoved: (id: string, list: Passkeys | null) => void;
  open: boolean;
  /** Kept after closing, so the closing dialog keeps its title */
  passkey: Passkey | null;
  restoreFocus: () => HTMLElement | null;
}>) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Set at once, not on the next render as `pending` is: a double press
  // must not send the removal twice
  const sending = useRef(false);

  const openChange = (next: boolean) => {
    if (!next) {
      setError(null);
    }
    onOpenChange(next);
  };
  const confirm = () => {
    if (!passkey || sending.current) {
      return;
    }
    sending.current = true;
    const { id } = passkey;
    startTransition(async () => {
      const result = await settled(() => removePasskey(id));
      sending.current = false;
      if (result.ok || result.error === 'not-found') {
        onRemoved(id, result.ok ? result.data : null);
        showToast({ title: PASSKEY_DONE.remove });
        return;
      }
      setError(passkeyErrorText('remove', result.error));
    });
  };
  const title = passkey ? `Remove ${passkey.name}?` : 'Remove passkey?';

  return (
    <Dialog
      description={DESCRIPTION}
      onOpenChange={openChange}
      open={open}
      restoreFocus={restoreFocus}
      title={title}
      variant="plain"
    >
      {error ? (
        <p className="text-meta text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <DialogFooter>
        <DialogClose>Cancel</DialogClose>
        <Button
          className={DANGER_FILLED_BUTTON}
          onClick={confirm}
          pending={pending}
          variant="tonal"
        >
          Remove passkey
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
