'use client';

import type { Passkey, Passkeys } from '@tvseri.es/schemas';
import { memo, useCallback } from 'react';

import Button from '@/components/ui/button/Button';
import { pencilGlyph, trashGlyph } from '@/components/ui/icon/glyphs';
import { DANGER_BUTTON, SM_BUTTON } from '@/lib/connections/appButtons';
import { DataRow } from '../../_components/DataCard';
import PasskeyDates from './PasskeyDates';
import RenameField from './RenameField';

const REMOVE_CLASSES = `${DANGER_BUTTON} ${SM_BUTTON}`;

/** Focuses a control as it mounts: a row's Rename after its field closes */
const focusOnMount = (element: HTMLButtonElement | null) => {
  element?.focus();
};

type Props = Readonly<{
  editing: boolean;
  onCancel: (id: string) => void;
  onEdit: (id: string) => void;
  onRemove: (passkey: Passkey) => void;
  onRenamed: (id: string, list: Passkeys) => void;
  passkey: Passkey;
  /** Its field just closed: Rename takes focus back */
  refocus: boolean;
}>;

/** One passkey: its name and dates, Rename (in place) and Remove */
function PasskeyRow({
  editing,
  onCancel,
  onEdit,
  onRemove,
  onRenamed,
  passkey,
  refocus,
}: Props) {
  const edit = useCallback(() => onEdit(passkey.id), [onEdit, passkey.id]);
  const remove = useCallback(() => onRemove(passkey), [onRemove, passkey]);
  if (editing) {
    return (
      <RenameField
        onCancel={onCancel}
        onRenamed={onRenamed}
        passkey={passkey}
      />
    );
  }
  const renameLabel = `Rename ${passkey.name}`;
  const removeLabel = `Remove ${passkey.name}`;
  const renameRef = refocus ? focusOnMount : undefined;
  const actions = (
    <span className="flex shrink-0 gap-2">
      <Button
        aria-label={renameLabel}
        className={SM_BUTTON}
        icon={pencilGlyph}
        onClick={edit}
        ref={renameRef}
        variant="quiet"
      >
        Rename
      </Button>
      <Button
        aria-label={removeLabel}
        className={REMOVE_CLASSES}
        icon={trashGlyph}
        onClick={remove}
        variant="tonal"
      >
        Remove
      </Button>
    </span>
  );
  return (
    <DataRow action={actions} title={passkey.name}>
      <PasskeyDates
        createdAt={passkey.createdAt}
        lastUsedAt={passkey.lastUsedAt}
      />
    </DataRow>
  );
}

const MemoPasskeyRow = memo(PasskeyRow);
MemoPasskeyRow.displayName = 'PasskeyRow';

export default MemoPasskeyRow;
