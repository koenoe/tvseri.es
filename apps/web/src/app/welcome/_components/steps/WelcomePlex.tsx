'use client';

import MediaServerGroup from '@/components/connections/MediaServerGroup';
import PlexPass from '@/components/connections/pass/PlexPass';
import PlexRow from '@/components/connections/pass/PlexRow';
import Wallet from '@/components/connections/pass/Wallet';
import { isLinkedPlexCard } from '@/lib/connections/plexPassView';

import type { WelcomeConnections } from '../../_lib/types';

type Props = Readonly<{ connections: WelcomeConnections }>;

/** Plex's card once linked (a pass, as Connected apps draws it); null before */
export const linkedPlexOf = (connections: WelcomeConnections) => {
  const plex = connections.plex;
  return plex && isLinkedPlexCard(plex.card)
    ? {
        card: plex.card,
        createdAt: plex.createdAt ?? '',
        lastReceivedAt: plex.lastReceivedAt,
      }
    : null;
};

/**
 * Plex's pass off desktop Chromium, linked: the wallet's only pass, still
 * (no page: its face carries the URL and steps, the fix, the switch), so
 * a link made here lands in front (`arrival`)
 */
export function WelcomePlexWallet({ connections }: Props) {
  const plex = linkedPlexOf(connections);
  return plex ? (
    <Wallet front="plex" ids={['plex']} still>
      <PlexPass card={plex.card} lastReceivedAt={plex.lastReceivedAt} />
    </Wallet>
  ) : null;
}

/**
 * Bring in your history's Media server, on every browser: Plex's row under
 * the services while it isn't linked (`passes-spec` w1). Linked, it is a
 * pass above them, as on Connected apps
 */
export default function WelcomePlex({ connections }: Props) {
  const card = connections.plex?.card;
  return card?.create ? (
    <div data-slot="welcome-plex">
      <MediaServerGroup>
        <PlexRow
          name={card.name}
          text={card.status.text}
          toast={card.create.toast}
        />
      </MediaServerGroup>
    </div>
  ) : null;
}
