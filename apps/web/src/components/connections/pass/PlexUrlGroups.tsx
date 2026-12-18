'use client';

import Button from '@/components/ui/button/Button';
import { historyGlyph } from '@/components/ui/icon/glyphs';
import { MD_BUTTON } from '@/lib/connections/appButtons';
import type { LinkedPlexCard } from '@/lib/connections/plexPassView';
import ConfirmRow from '../ConfirmRow';
import type usePlexUrl from '../usePlexUrl';
import { PlexUrlField } from './PlexZone';
import { GROUP, LINE, ROW, TITLE } from './pageGroups';
import type { PlexActions } from './usePlexActions';

/** Your URL once Plex is live, and New URL behind a confirm */
export default function PlexUrlGroups({
  account,
  card,
  url,
}: Readonly<{
  account: PlexActions;
  card: LinkedPlexCard;
  url: ReturnType<typeof usePlexUrl>;
}>) {
  const { newUrl } = card.actions;
  const regenTrigger = account.trigger('regen');
  return (
    <section className={GROUP}>
      <div className="flex flex-col gap-3 py-3">
        <h3 className={TITLE}>{card.url.words.title}</h3>
        <PlexUrlField prefix={card.url.prefix} url={url} />
      </div>
      {account.asking === 'regen' ? (
        // The row gives way to its confirm, whose question is its
        // message, so the warning reads once (as Disconnect's)
        <ConfirmRow
          className="rounded-none bg-transparent px-0"
          confirm={newUrl.confirm}
          onCancel={account.cancel}
          onConfirm={account.regen}
          pending={account.pending}
          tone="danger"
        >
          {newUrl.message}
        </ConfirmRow>
      ) : (
        <div className={ROW}>
          <div className="flex min-w-0 flex-1 flex-col">
            <h3 className={TITLE}>{newUrl.label}</h3>
            <p className={LINE}>{newUrl.message}</p>
          </div>
          <Button
            className={MD_BUTTON}
            icon={historyGlyph}
            onClick={account.askRegen}
            ref={regenTrigger}
            variant="tonal"
          >
            {newUrl.label}
          </Button>
        </div>
      )}
    </section>
  );
}
