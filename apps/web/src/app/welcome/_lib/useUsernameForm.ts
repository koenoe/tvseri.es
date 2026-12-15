'use client';

import type { AppWelcome } from '@tvseri.es/schemas';
import { type ChangeEvent, useCallback, useRef, useState } from 'react';

import { showToast } from '@/components/ui/toast/showToast';
import type { ProfileError } from '@/lib/account/profile';
import { updateProfile } from '@/lib/account/updateProfile';
import { usernameHint } from '@/lib/account/usernameHint';
import { useUsernameAvailability } from '@/lib/account/useUsernameAvailability';
import type { ActionResult } from '@/lib/actions/result';
import { SAVE_FAILED } from '@/lib/actions/saveFailed';
import { keepUsername } from '@/lib/welcome/actions';

import type { WelcomeView } from './types';

/** The username step's form: the bar's primary submits it from outside (`form=`) */
export const USERNAME_FORM = 'welcome-username';

type Saved = WelcomeView['saved'];

/**
 * The username step's draft, held by the stage so the action bar knows
 * whether Continue can go (`blocked`) while rendering. Continue moves on at
 * once and saves behind it: the handle shows as chosen until the server
 * refuses it, then rolls back with a toast. `pending` is the save in flight.
 */
export default function useUsernameForm(
  initial: Saved,
  words: AppWelcome['username'],
) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial.username);
  const [altIndex, setAltIndex] = useState(0);
  const pending = useRef<Promise<unknown> | null>(null);
  const { forDraft, isChecking, markTaken, onDraft } = useUsernameAvailability(
    saved.username,
  );
  const hint = usernameHint({
    availability: forDraft(draft),
    draft,
    oldLink: false,
    saved: saved.username,
  });
  const checking = isChecking(draft);
  const blocked = !hint.canSave || checking;

  const choose = useCallback(
    (value: string) => {
      setDraft(value);
      onDraft(value);
    },
    [onDraft],
  );

  const change = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => choose(event.target.value),
    [choose],
  );

  const another = useCallback(() => {
    const pool = words.alternatives;
    if (pool.length === 0) {
      return;
    }
    let step = altIndex;
    let next = pool[step % pool.length] ?? draft;
    if (next === draft && pool.length > 1) {
      step += 1;
      next = pool[step % pool.length] ?? draft;
    }
    setAltIndex(step + 1);
    choose(next);
  }, [altIndex, choose, draft, words.alternatives]);

  const submit = useCallback(
    (forward: () => void) => {
      if (blocked) {
        return;
      }
      const chosen = draft;
      const before = saved;
      const rollBack = (title: string) => {
        setSaved(before);
        setDraft(before.username);
        showToast({ title, tone: 'error' });
      };
      const save: Promise<ActionResult<unknown, ProfileError>> =
        chosen === before.username
          ? keepUsername()
          : updateProfile({ name: before.name, username: chosen });
      // Before moving on: arriving on the last step waits for it
      pending.current = save
        .then((result) => {
          if (result.ok) {
            return;
          }
          if (result.error === 'taken') {
            markTaken(chosen);
            rollBack(words.taken);
            return;
          }
          rollBack(SAVE_FAILED);
        })
        .catch(() => rollBack(SAVE_FAILED));
      setSaved({ ...before, username: chosen });
      forward();
    },
    [blocked, draft, markTaken, saved, words.taken],
  );

  return {
    another,
    blocked,
    change,
    checking,
    draft,
    hint,
    pending,
    saved,
    submit,
  };
}

export type UsernameForm = ReturnType<typeof useUsernameForm>;
