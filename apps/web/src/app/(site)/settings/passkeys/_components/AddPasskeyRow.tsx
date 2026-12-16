'use client';

import PasskeyAddLine from '@/components/passkeys/PasskeyAddLine';
import { useWebAuthnSupport } from '@/components/passkeys/useWebAuthnSupport';
import Button from '@/components/ui/button/Button';
import { plusGlyph } from '@/components/ui/icon/glyphs';
import type { PasskeyError } from '@/lib/account/passkeys';
import { MD_BUTTON } from '@/lib/connections/appButtons';
import {
  PASSKEY_ADD,
  PASSKEY_ADD_LINE,
  PASSKEY_LIMIT_LINE,
  PASSKEY_UNSUPPORTED_LINE,
} from '@/lib/passkeys/passkeyCopy';
import { DataRow } from '../../_components/DataCard';

type Props = Readonly<{
  canAdd: boolean;
  /** The last add's failure, beside the button */
  error: PasskeyError | null;
  /** The button's id: focus lands on it after a removal */
  id: string;
  onAdd: () => void;
  pending: boolean;
}>;

/**
 * Add a passkey: off with the reason at the limit, explained instead where
 * the browser can't make one; a failure takes the line (`PasskeyAddLine`).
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
  const idle =
    supported === false
      ? PASSKEY_UNSUPPORTED_LINE
      : canAdd
        ? PASSKEY_ADD_LINE
        : PASSKEY_LIMIT_LINE;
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
        aria-label={PASSKEY_ADD.title}
        className={MD_BUTTON}
        icon={plusGlyph}
        id={id}
        onClick={add}
        pending={pending}
        variant="tonal"
      >
        {PASSKEY_ADD.action}
      </Button>
    );
  return (
    <DataRow action={action} title={PASSKEY_ADD.title}>
      <PasskeyAddLine error={error} id={lineId} idle={idle} />
    </DataRow>
  );
}
