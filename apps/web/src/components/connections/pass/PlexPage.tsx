'use client';

import type { ReactNode } from 'react';

import Button from '@/components/ui/button/Button';
import type {
  LinkedPlexCard,
  PlexPassView,
} from '@/lib/connections/plexPassView';
import { PLEX_WORDS } from '@/lib/connections/plexWords';
import { takeOwedFocus } from '../appToggleId';
import type usePlexUrl from '../usePlexUrl';
import DangerGroup from './DangerGroup';
import HoldsPlace from './HoldsPlace';
import PlexPauseRow, { PLEX_PAUSE_ID } from './PlexPauseRow';
import PlexUrlGroups from './PlexUrlGroups';
import PlexWhoRow from './PlexWhoRow';
import { GROUP, LINE, ROW, TITLE } from './pageGroups';
import type { PlexActions } from './usePlexActions';

type Settings = Readonly<{
  onlyAccountId: number | null;
  paused: boolean;
  setOnlyAccountId: (id: number | null) => void;
}>;

/**
 * The blocks under Plex's opened pass: what came in earlier, its options
 * (a pause stands above them), its URL, then Disconnect. While its
 * face still sets it up, only Disconnect. New URL and Disconnect ask first.
 */
export default function PlexPage({
  account,
  card,
  earlier,
  settings,
  togglePause,
  url,
  view,
}: Readonly<{
  account: PlexActions;
  card: LinkedPlexCard;
  earlier: ReactNode;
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
      {settings.paused ? (
        <section className={GROUP}>
          <div className={ROW}>
            <div className="flex min-w-0 flex-1 flex-col">
              <h3 className={TITLE}>{PLEX_WORDS.pause.paused}</h3>
              <p className={LINE}>{PLEX_WORDS.resume.line}</p>
            </div>
            <Button
              id={PLEX_PAUSE_ID}
              onClick={togglePause}
              ref={takeOwedFocus}
              size="sm"
              variant="primary"
            >
              {PLEX_WORDS.resume.button}
            </Button>
          </div>
        </section>
      ) : null}
      {earlier}
      {view.settled ? (
        <>
          {/* Resume comes and goes above: the options stay under the finger */}
          <HoldsPlace className={GROUP} when={settings.paused}>
            {settings.paused ? null : (
              <PlexPauseRow
                className="min-h-16 py-2.5"
                onToggle={togglePause}
                paused={settings.paused}
                words={options.pause}
              />
            )}
            <PlexWhoRow
              onlyAccountId={settings.onlyAccountId}
              setOnlyAccountId={settings.setOnlyAccountId}
              who={options.who}
            />
          </HoldsPlace>
          <PlexUrlGroups account={account} card={card} url={url} />
        </>
      ) : null}
      <section className={GROUP}>
        <DangerGroup
          confirm={revoke}
          label={actions.disconnect.label}
          line={actions.disconnect.message}
          onPress={account.askRevoke}
          ref={revokeTrigger}
        />
      </section>
    </>
  );
}
