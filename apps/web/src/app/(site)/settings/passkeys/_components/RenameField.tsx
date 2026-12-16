'use client';

import type { Passkey, Passkeys } from '@tvseri.es/schemas';
import { type KeyboardEvent, useId } from 'react';

import Button from '@/components/ui/button/Button';
import InputShell, { INPUT_CLASS } from '@/components/ui/field/InputShell';
import { SM_BUTTON } from '@/lib/connections/appButtons';
import { PASSKEY_NAME_LABEL } from '@/lib/passkeys/passkeyCopy';
import { useRename } from './useRename';

const SAVE_CLASSES = `${SM_BUTTON} font-semibold`;

/** The field takes focus with its name selected, ready to type over */
const selectOnMount = (input: HTMLInputElement | null) => {
  input?.focus();
  input?.select();
};

/**
 * Rename in place: Enter (or Save) saves, Escape (or Cancel) leaves it as
 * it was. A refusal is read out under the field, which it describes.
 */
export default function RenameField({
  onCancel,
  onRenamed,
  passkey,
}: Readonly<{
  onCancel: (id: string) => void;
  onRenamed: (id: string, list: Passkeys) => void;
  passkey: Passkey;
}>) {
  const inputId = useId();
  const hintId = useId();
  const { change, error, name, pending, save } = useRename(
    passkey,
    onCancel,
    onRenamed,
  );
  const cancel = () => onCancel(passkey.id);
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      cancel();
    }
  };
  const invalid = error ? true : undefined;

  return (
    <form className="flex flex-col gap-2" noValidate onSubmit={save}>
      <label className="text-body-sm font-semibold" htmlFor={inputId}>
        {PASSKEY_NAME_LABEL}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <InputShell className="h-10 min-w-48 flex-1 px-3">
          <input
            aria-describedby={hintId}
            aria-invalid={invalid}
            autoComplete="off"
            className={INPUT_CLASS}
            id={inputId}
            onChange={change}
            onKeyDown={keyDown}
            ref={selectOnMount}
            spellCheck={false}
            type="text"
            value={name}
          />
        </InputShell>
        <Button
          className={SAVE_CLASSES}
          pending={pending}
          type="submit"
          variant="primary"
        >
          Save
        </Button>
        <Button className={SM_BUTTON} onClick={cancel} variant="quiet">
          Cancel
        </Button>
      </div>
      <span aria-live="polite" className="text-caption text-danger" id={hintId}>
        {error}
      </span>
    </form>
  );
}
