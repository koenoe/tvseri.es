'use client';

import type { Passkey, Passkeys } from '@tvseri.es/schemas';
import { useCallback, useState } from 'react';

import { showToast } from '@/components/ui/toast/showToast';
import { PASSKEY_DONE } from '@/lib/passkeys/passkeyCopy';

/**
 * The card's state: the list (the server's, then each change's answer), the
 * row being renamed, the row whose Rename takes focus back, and the passkey
 * Remove asks about (kept while its dialog closes)
 */
export function usePasskeyList(initial: Passkeys) {
  const [list, setList] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [refocus, setRefocus] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Passkey | null>(null);
  const [asking, setAsking] = useState(false);

  const added = useCallback((next: Passkeys) => {
    setList(next);
    showToast({ title: PASSKEY_DONE.add });
  }, []);
  const edit = useCallback((id: string) => {
    setRefocus(null);
    setEditing(id);
  }, []);
  const stopEditing = useCallback((id: string) => {
    setRefocus(id);
    setEditing(null);
  }, []);
  const renamed = useCallback(
    (id: string, next: Passkeys) => {
      setList(next);
      stopEditing(id);
    },
    [stopEditing],
  );
  const askRemove = useCallback((passkey: Passkey) => {
    setRemoving(passkey);
    setAsking(true);
  }, []);
  // `null`: it was gone already (removed on another device)
  const removed = useCallback((id: string, next: Passkeys | null) => {
    setList(
      (current) =>
        next ?? {
          ...current,
          canAdd: true,
          passkeys: current.passkeys.filter((passkey) => passkey.id !== id),
        },
    );
    setAsking(false);
  }, []);

  return {
    added,
    asking,
    askRemove,
    edit,
    editing,
    list,
    refocus,
    removed,
    removing,
    renamed,
    setAsking,
    stopEditing,
  };
}
