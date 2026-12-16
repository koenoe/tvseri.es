'use client';

import { AnimatePresence } from 'motion/react';
import { useTransition } from 'react';
import { appToggleId } from '@/components/connections/AppsAccordion';
import ConfirmRow from '@/components/connections/ConfirmRow';
import useConfirm from '@/components/connections/useConfirm';
import Button from '@/components/ui/button/Button';
import { closeGlyph, historyGlyph } from '@/components/ui/icon/glyphs';
import { showToast } from '@/components/ui/toast/showToast';
import { createPlexUrl, disconnectPlex } from '@/lib/connections/actions';
import { DANGER_BUTTON, MD_BUTTON } from '@/lib/connections/appButtons';
import { PLEX_ERROR_TEXT } from '@/lib/connections/plexCopy';

const DANGER_CLASSES = `${DANGER_BUTTON} ${MD_BUTTON}`;

export default function PlexAccountActions({
  onDisconnected,
  onRegenerated,
}: Readonly<{ onDisconnected: () => void; onRegenerated: () => void }>) {
  const { ask, asking, cancel, close, trigger } = useConfirm<
    'regen' | 'revoke'
  >();
  const [pending, startTransition] = useTransition();

  const run = (
    action: typeof createPlexUrl,
    done: string,
    onDone: () => void,
    focus: Parameters<typeof close>[0],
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

  const askRegen = () => ask('regen');
  const askRevoke = () => ask('revoke');
  const regenTrigger = trigger('regen');
  const revokeTrigger = trigger('revoke');
  const regen = () =>
    run(
      createPlexUrl,
      'New URL created: paste it into Plex. It works within a minute.',
      onRegenerated,
      'trigger',
    );
  const revoke = () =>
    run(
      disconnectPlex,
      'Plex disconnected: the URL no longer works',
      onDisconnected,
      // the card goes back to setting up: its actions leave
      { id: appToggleId('plex') },
    );
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          className={MD_BUTTON}
          icon={historyGlyph}
          onClick={askRegen}
          ref={regenTrigger}
          variant="tonal"
        >
          New URL
        </Button>
        <Button
          className={DANGER_CLASSES}
          icon={closeGlyph}
          onClick={askRevoke}
          ref={revokeTrigger}
          variant="tonal"
        >
          Disconnect
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {asking === 'regen' ? (
          <ConfirmRow
            confirm="Create a new URL"
            key="regen"
            onCancel={cancel}
            onConfirm={regen}
            pending={pending}
            tone="danger"
          >
            Your current URL stops working straight away. You’ll paste the new
            one into Plex.
          </ConfirmRow>
        ) : null}
        {asking === 'revoke' ? (
          <ConfirmRow
            confirm="Disconnect Plex"
            key="revoke"
            onCancel={cancel}
            onConfirm={revoke}
            pending={pending}
            tone="danger"
          >
            Plex stops marking episodes here. What’s already marked stays.
          </ConfirmRow>
        ) : null}
      </AnimatePresence>
    </>
  );
}
