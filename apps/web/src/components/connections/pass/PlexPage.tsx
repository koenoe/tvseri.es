'use client';

import type {
  LinkedPlexCard,
  PlexPassView,
} from '@/lib/connections/plexPassView';
import type usePlexUrl from '../usePlexUrl';
import DangerGroup from './DangerGroup';
import PlexPauseRow from './PlexPauseRow';
import PlexUrlGroups from './PlexUrlGroups';
import PlexWhoRow from './PlexWhoRow';
import { GROUP } from './pageGroups';
import type { PlexActions } from './usePlexActions';

type Settings = Readonly<{
  onlyAccountId: number | null;
  paused: boolean;
  setOnlyAccountId: (id: number | null) => void;
}>;

/**
 * Plex's page (`passes-spec` §1.3, §1.7), opened in place under the wallet:
 * the URL (the fix while refused; its steps while waiting; New URL once
 * live), the options (the pause unless the face has it), then Disconnect.
 * New URL and Disconnect ask first.
 */
export default function PlexPage({
  account,
  card,
  settings,
  togglePause,
  url,
  view,
}: Readonly<{
  account: PlexActions;
  card: LinkedPlexCard;
  settings: Settings;
  togglePause: () => void;
  url: ReturnType<typeof usePlexUrl>;
  view: PlexPassView;
}>) {
  const { actions, options } = card;
  const revokeTrigger = account.trigger('revoke');
  const revoke =
    account.asking === 'revoke'
      ? {
          label: actions.disconnect.confirm,
          onCancel: account.cancel,
          onConfirm: account.revoke,
          pending: account.pending,
        }
      : null;
  return (
    <>
      <PlexUrlGroups
        account={account}
        card={card}
        fault={view.status.text}
        kind={view.page.url}
        url={url}
      />
      <section className={GROUP}>
        {view.page.pause ? (
          <PlexPauseRow
            className="py-4"
            onToggle={togglePause}
            paused={settings.paused}
            words={options.pause}
          />
        ) : null}
        <PlexWhoRow
          onlyAccountId={settings.onlyAccountId}
          setOnlyAccountId={settings.setOnlyAccountId}
          who={options.who}
        />
      </section>
      <DangerGroup
        confirm={revoke}
        label={actions.disconnect.label}
        line={actions.disconnect.message}
        onPress={account.askRevoke}
        ref={revokeTrigger}
      />
    </>
  );
}
