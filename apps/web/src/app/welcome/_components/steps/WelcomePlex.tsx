'use client';

import MediaServerGroup from '@/components/connections/MediaServerGroup';
import PlexPass from '@/components/connections/pass/PlexPass';
import PlexRow from '@/components/connections/pass/PlexRow';
import StillWallet from '@/components/connections/pass/StillWallet';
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

const PLEX = ['plex'] as const;

/**
 * Plex's pass off desktop Chromium, linked: the stack's only pass. Nothing
 * opens here: its face carries the URL and steps, or the fix
 */
export function WelcomePlexWallet({ connections }: Props) {
  const plex = linkedPlexOf(connections);
  return plex ? (
    <StillWallet ids={PLEX}>
      <PlexPass card={plex.card} lastReceivedAt={plex.lastReceivedAt} />
    </StillWallet>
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
