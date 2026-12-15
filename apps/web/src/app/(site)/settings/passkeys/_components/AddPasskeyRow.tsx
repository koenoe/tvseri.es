'use client';

import { useWebAuthnSupport } from '@/components/passkeys/useWebAuthnSupport';
import Button from '@/components/ui/button/Button';
import { plusGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';
import { MD_BUTTON } from '@/lib/connections/appButtons';
import {
  PASSKEY_ADD_LINE,
  PASSKEY_LIMIT_LINE,
  PASSKEY_UNSUPPORTED_LINE,
} from '@/lib/passkeys/passkeyCopy';
import { DataRow } from '../../_components/DataCard';

type Props = Readonly<{
  canAdd: boolean;
  /** The last add's failure, beside the button */
  error: string | null;
  /** The button's id: focus lands on it after a removal */
  id: string;
  onAdd: () => void;
  pending: boolean;
}>;

/**
 * Add a passkey: off with the reason at the limit, explained instead where
 * the browser can't make one. The line is a live region: a failure is read
 * out where it happened.
 */
export default function AddPasskeyRow({
  canAdd,
  error,
  id,
  onAdd,
  pending,
}: Props) {
  const supported = useWebAuthnSupport();
  const lineId = `${id}-line`;
  const line =
    error ??
    (supported === false
      ? PASSKEY_UNSUPPORTED_LINE
      : canAdd
        ? PASSKEY_ADD_LINE
        : PASSKEY_LIMIT_LINE);
  const lineClasses = cn(error && 'text-danger');
  const add = () => {
    if (canAdd) {
      onAdd();
    }
  };
  const blocked = canAdd ? undefined : true;
  const action =
    supported === false ? null : (
      <Button
        aria-describedby={lineId}
        aria-disabled={blocked}
        aria-label="Add a passkey"
        className={MD_BUTTON}
        icon={plusGlyph}
        id={id}
        onClick={add}
        pending={pending}
        variant="tonal"
      >
        Add
      </Button>
    );
  return (
    <DataRow action={action} title="Add a passkey">
      <span aria-live="polite" className={lineClasses} id={lineId}>
        {line}
      </span>
    </DataRow>
  );
}
