'use client';

import type { Passkeys } from '@tvseri.es/schemas';
import { useCallback, useId, useRef } from 'react';

import { usePasskeyAdd } from '@/components/passkeys/usePasskeyAdd';
import { PASSKEYS_EMPTY, PASSKEYS_TITLE } from '@/lib/passkeys/passkeyCopy';

import { DataCard, DataRow } from '../../_components/DataCard';
import AddPasskeyRow from './AddPasskeyRow';
import PasskeyRow from './PasskeyRow';
import RemovePasskeyDialog from './RemovePasskeyDialog';
import { usePasskeyList } from './usePasskeyList';

const NO_ACTION = null;

/**
 * Settings' passkeys: the list as the server streamed it, then whatever the
 * last change answered (every action answers the whole list). Focus stays
 * where the member was: a rename hands it back to that row's Rename; a
 * removal, whose row is gone, to Add a passkey (or the card).
 */
export default function PasskeysCard({
  initial,
}: Readonly<{ initial: Passkeys }>) {
  const {
    added,
    askRemove,
    asking,
    edit,
    editing,
    list,
    refocus,
    removed,
    removing,
    renamed,
    setAsking,
    stopEditing,
  } = usePasskeyList(initial);
  const cardRef = useRef<HTMLDivElement>(null);
  const addId = useId();
  const { add, error, pending } = usePasskeyAdd(added);

  const focusAfterRemoval = useCallback(
    () => document.getElementById(addId) ?? cardRef.current,
    [addId],
  );

  const rows = list.passkeys.map((passkey) => (
    <li key={passkey.id}>
      <PasskeyRow
        editing={editing === passkey.id}
        onCancel={stopEditing}
        onEdit={edit}
        onRemove={askRemove}
        onRenamed={renamed}
        passkey={passkey}
        refocus={refocus === passkey.id}
      />
    </li>
  ));
  return (
    // a focus target only (a removal's last resort), never in the tab order
    <div className="outline-none" ref={cardRef} tabIndex={-1}>
      <DataCard dot="bg-white/75" title={PASSKEYS_TITLE}>
        {rows.length > 0 ? (
          <ul aria-label={PASSKEYS_TITLE} className="flex flex-col gap-6">
            {rows}
          </ul>
        ) : (
          <DataRow action={NO_ACTION} title={PASSKEYS_EMPTY.title}>
            {PASSKEYS_EMPTY.body}
          </DataRow>
        )}
        <AddPasskeyRow
          canAdd={list.canAdd}
          error={error}
          id={addId}
          onAdd={add}
          pending={pending}
        />
      </DataCard>
      <RemovePasskeyDialog
        onOpenChange={setAsking}
        onRemoved={removed}
        open={asking}
        passkey={removing}
        restoreFocus={focusAfterRemoval}
      />
    </div>
  );
}
