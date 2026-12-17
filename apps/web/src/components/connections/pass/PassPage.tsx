'use client';

import type { AppConnectionCard } from '@tvseri.es/schemas';
import type { ComponentProps, ReactNode } from 'react';

import ServiceAccountActions from '../ServiceAccountActions';
import PageSyncGroup from './PageSyncGroup';
import { GROUP, LINE, ROW, TITLE } from './pageGroups';

/**
 * A pass's page (`passes-spec` §1.3), opened in place under the wallet: To
 * review where there are entries, the sync and how far back, the account.
 * The latest marks aren't here on the web: Brought in beside it shows them.
 */
export default function PassPage({
  card,
  notThisShow,
  onDisconnected,
  review,
  since,
  syncing,
}: Readonly<{
  card: Readonly<
    Pick<AppConnectionCard, 'profile' | 'state' | 'sync' | 'syncNow'>
  >;
  /** The titles later syncs won't match (server-rendered) */
  notThisShow: ReactNode;
  onDisconnected: () => void;
  /** To review (server-rendered), only with entries */
  review: ReactNode;
  /** How far back the first sync read (`pageSince`); null when not known */
  since: ComponentProps<typeof PageSyncGroup>['since'];
  syncing: boolean;
}>) {
  return (
    <>
      {review}
      {card.sync ? (
        <PageSyncGroup
          since={since}
          sync={card.sync}
          syncing={syncing}
          syncNow={card.syncNow !== null}
        />
      ) : null}
      {card.profile ? (
        <section className={GROUP}>
          <div className={ROW}>
            <div className="flex min-w-0 flex-col">
              <h3 className={TITLE}>{card.profile.title}</h3>
              <p className={LINE}>{card.profile.line}</p>
            </div>
          </div>
        </section>
      ) : null}
      {notThisShow}
      <ServiceAccountActions
        onDisconnected={onDisconnected}
        signedOut={card.state === 'signed-out'}
      />
    </>
  );
}
