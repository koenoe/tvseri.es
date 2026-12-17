'use client';

import { useTransition } from 'react';

import { showToast } from '@/components/ui/toast/showToast';
import { createPlexUrl, disconnectPlex } from '@/lib/connections/actions';
import { PLEX_ERROR_TEXT } from '@/lib/connections/plexCopy';
import type { LinkedPlexCard } from '@/lib/connections/plexPassView';
import { appToggleId, oweAppFocus } from '../appToggleId';
import useConfirm from '../useConfirm';

type Ask = 'regen' | 'revoke';

/**
 * Plex's URL and account writes on its pass and page, as production's: New
 * URL and Disconnect behind a confirm (neither can be undone: the old URL
 * stops working, or the scrobbles stop), each toasting once done. A refused
 * URL's Create a new URL needs no question: the fix already says it.
 */
export default function usePlexActions({
  actions,
  forget,
  showFresh,
}: Readonly<{
  actions: LinkedPlexCard['actions'];
  /** After Disconnect: the URL is gone */
  forget: () => void;
  /** After a new URL: show it */
  showFresh: () => void;
}>) {
  const { ask, asking, cancel, close, trigger } = useConfirm<Ask>();
  const [pending, startTransition] = useTransition();
  const run = (
    action: typeof createPlexUrl,
    done: string,
    onDone: () => void,
    focus?: Parameters<typeof close>[0],
  ) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        showToast({ title: PLEX_ERROR_TEXT[result.error], tone: 'error' });
        return;
      }
      close(focus);
      onDone();
      showToast({ title: done });
    });
  return {
    asking,
    askRegen: () => ask('regen'),
    askRevoke: () => ask('revoke'),
    cancel,
    // The fix leaves once the URL works: focus goes to Plex's head, the
    // URL next after it
    fix: () =>
      run(createPlexUrl, actions.newUrl.toast, () => {
        showFresh();
        document.getElementById(appToggleId('plex'))?.focus();
      }),
    pending,
    regen: () => run(createPlexUrl, actions.newUrl.toast, showFresh, 'trigger'),
    // The pass leaves with the refresh: its row under Media server takes
    // focus as it comes (`PlexRow`)
    revoke: () =>
      run(disconnectPlex, actions.disconnect.toast, () => {
        oweAppFocus('plex');
        forget();
      }),
    trigger,
  };
}

export type PlexActions = ReturnType<typeof usePlexActions>;
