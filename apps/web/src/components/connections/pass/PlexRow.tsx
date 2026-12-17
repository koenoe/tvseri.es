'use client';

import { useTransition } from 'react';

import { showToast } from '@/components/ui/toast/showToast';
import { createPlexUrl } from '@/lib/connections/actions';
import { PLEX_ERROR_TEXT } from '@/lib/connections/plexCopy';
import { appToggleId, oweAppFocus, takeOwedFocus } from '../appToggleId';
import usePlexHint from '../usePlexHint';
import AppRow from './AppRow';
import { cancelArrival, expectArrival } from './arrival';

/**
 * Plex not linked: its row under Media server. A press creates the URL in
 * any browser (no extension), and the refreshed page brings Plex's pass in
 * front with its page open, the URL on it (`passes-spec` §1.7, p3)
 */
export default function PlexRow({
  name,
  text,
  toast,
}: Readonly<{
  name: string;
  /** "Not connected" */
  text: string;
  /** Said once the URL exists */
  toast: string;
}>) {
  const [pending, startTransition] = useTransition();
  usePlexHint('none');
  const create = () =>
    startTransition(async () => {
      // Before the write: its refresh may bring the pass before it answers,
      // and its head takes focus from the row that leaves
      expectArrival('plex');
      oweAppFocus('plex');
      const result = await createPlexUrl();
      if (!result.ok) {
        cancelArrival('plex');
        showToast({ title: PLEX_ERROR_TEXT[result.error], tone: 'error' });
        return;
      }
      showToast({ title: toast });
    });
  return (
    <AppRow
      app="plex"
      dot={pending ? 'running' : null}
      // Where the pass's head was: a link to Plex's toggle still finds it
      id={appToggleId('plex')}
      name={name}
      onPress={create}
      pending={pending}
      // After a Disconnect, it takes focus as the refresh brings it
      ref={takeOwedFocus}
      text={text}
    />
  );
}
