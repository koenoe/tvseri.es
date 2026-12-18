'use client';

import type { AppConnectionCard } from '@tvseri.es/schemas';
import type { ComponentProps, ReactNode } from 'react';

import ServiceAccountActions from '../ServiceAccountActions';
import PageSyncGroup from './PageSyncGroup';
import { GROUP, LINE, ROW, TITLE } from './pageGroups';

/**
 * The blocks under an opened service's pass, in order: To review where
 * there are entries, what came in earlier, the sync and how far back, then
 * the account with Disconnect. A part with nothing to show isn't there.
 */
export default function PassPage({
  card,
  earlier,
  notThisShow,
  onDisconnected,
  review,
  since,
}: Readonly<{
  card: Readonly<
    Pick<
      AppConnectionCard,
      'id' | 'profile' | 'scope' | 'state' | 'sync' | 'syncNow'
    >
  >;
  earlier: ReactNode;
  /** The titles later syncs won't match (server-rendered) */
  notThisShow: ReactNode;
  onDisconnected: () => void;
  /** To review (server-rendered), only with entries */
  review: ReactNode;
  /** How far back the first sync read; null when not known */
  since: ComponentProps<typeof PageSyncGroup>['since'];
}>) {
  const syncNow = card.syncNow !== null;
  const signedOut = card.state === 'signed-out';
  // How far back and a first sync's run are the face's own
  const onFace =
    card.state === 'wait' &&
    (card.scope !== null || card.sync?.running !== null);
  return (
    <>
      {review}
      {earlier}
      {card.sync && !onFace ? (
        <PageSyncGroup
          service={card.id}
          signedOut={signedOut}
          since={since}
          sync={card.sync}
          syncNow={syncNow}
        />
      ) : null}
      <section className={GROUP}>
        {card.profile ? (
          <div className={ROW}>
            <div className="flex min-w-0 flex-col">
              <h3 className={TITLE}>{card.profile.title}</h3>
              <p className={LINE}>{card.profile.line}</p>
            </div>
          </div>
        ) : null}
        {notThisShow}
        <ServiceAccountActions
          onDisconnected={onDisconnected}
          signedOut={signedOut}
        />
      </section>
    </>
  );
}
