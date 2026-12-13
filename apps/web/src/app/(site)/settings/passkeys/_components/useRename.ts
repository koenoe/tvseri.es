'use client';

import {
  type Passkey,
  PasskeyNameSchema,
  type Passkeys,
} from '@tvseri.es/schemas';
import {
  type ChangeEvent,
  type FormEvent,
  useState,
  useTransition,
} from 'react';
import * as v from 'valibot';

import { showToast } from '@/components/ui/toast/showToast';
import { settled } from '@/lib/actions/settled';
import { renamePasskey } from '@/lib/passkeys/actions';
import { PASSKEY_DONE, passkeyErrorText } from '@/lib/passkeys/passkeyCopy';

/**
 * A rename's draft and its save. The name rule is the API's
 * (`PasskeyNameSchema`), checked here first; an unchanged name just closes
 * the field.
 */
export function useRename(
  passkey: Passkey,
  onCancel: (id: string) => void,
  onRenamed: (id: string, list: Passkeys) => void,
) {
  const [name, setName] = useState(passkey.name);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const change = (event: ChangeEvent<HTMLInputElement>) => {
    setName(event.target.value);
    setError(null);
  };
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = v.safeParse(PasskeyNameSchema, name);
    if (!parsed.success) {
      setError(parsed.issues[0].message);
      return;
    }
    if (pending) {
      return;
    }
    if (parsed.output === passkey.name) {
      onCancel(passkey.id);
      return;
    }
    startTransition(async () => {
      const result = await settled(() =>
        renamePasskey(passkey.id, parsed.output),
      );
      if (result.ok) {
        onRenamed(passkey.id, result.data);
        showToast({ title: PASSKEY_DONE.rename });
        return;
      }
      setError(passkeyErrorText('rename', result.error));
    });
  };
  return { change, error, name, pending, save };
}
