'use client';

import {
  type AppConnectionCard,
  type AppConnectionDetail,
  isManualSync,
} from '@tvseri.es/schemas';
import { type ReactNode, useCallback, useOptimistic } from 'react';

import { passView } from '@/lib/connections/passView';
import type { ServiceCardStatus } from '@/lib/connections/serviceCard';
import type { BrowserSupport } from '@/lib/extension/browserSupport';
import useExtension from '@/lib/extension/useExtension';
import { ManualSyncContext } from '../ManualSyncContext';
import { ServiceProvider } from '../ServiceContext';
import { SyncStartContext } from '../SyncStartContext';
import usePairing from '../usePairing';
import useSyncRefresh from '../useSyncRefresh';
import LinkedPass from './LinkedPass';
import type { ZoneCard } from './PassZoneOf';
import UnlinkedService from './UnlinkedService';
import useExtensionSync from './useExtensionSync';
import useFreshZone from './useFreshZone';

/** What a pass draws of the server's card (`webCardOf`) */
export type WebPassCard = ZoneCard &
  Readonly<
    Pick<
      AppConnectionCard,
      | 'colours'
      | 'connect'
      | 'id'
      | 'name'
      | 'profile'
      | 'reviewCue'
      | 'state'
      | 'status'
      | 'syncNow'
    >
  >;

/**
 * A streaming service's place on the page: its pass while linked or being
 * linked (`LinkedPass`), else its row (`UnlinkedService`). What outlives
 * the change from one to the other is here: the code, the extension, and
 * the face it last had.
 */
export default function ServicePass({
  activity = null,
  browser,
  card,
  notThisShow = null,
  review = null,
  status: loaded,
}: Readonly<{
  /** What it brought in lately, for Earlier and a pressed day; null before any */
  activity?: AppConnectionDetail['activity'];
  browser: BrowserSupport;
  card: WebPassCard;
  notThisShow?: ReactNode;
  review?: ReactNode;
  /** The link's scalars; null before one */
  status: ServiceCardStatus | null;
}>) {
  const { id } = card;
  const landed = loaded?.connected === true && loaded.status === 'ok';
  const extension = useExtension(
    id,
    !loaded?.connected || card.state === 'signed-out' || isManualSync(id),
    browser,
  );
  const pairing = usePairing(id, extension.id, landed);
  useSyncRefresh(id, loaded?.sync ?? null);
  const issuing = pairing.linked !== null;
  const [starting, setStarting] = useOptimistic(false);
  const start = useCallback(() => setStarting(true), [setStarting]);
  const view = passView(
    {
      connect: card.connect,
      name: card.name,
      running: card.sync?.running != null,
      scope: card.scope !== null,
      state: card.state,
      status: card.status,
    },
    {
      confirming: pairing.confirming,
      extension: extension.check,
      issuing,
      pairing: pairing.code !== null,
      starting: starting || pairing.syncing,
    },
  );
  const fresh = useFreshZone(view.zone);
  const manualSync = useExtensionSync(id, loaded, extension.check, pairing);
  if (card.state === 'none' && !issuing) {
    return (
      <UnlinkedService
        card={card}
        extension={extension.check}
        notThisShow={notThisShow}
        pairing={pairing}
      />
    );
  }
  return (
    <ServiceProvider service={id}>
      <SyncStartContext value={start}>
        <ManualSyncContext value={manualSync}>
          <LinkedPass
            activity={activity}
            card={card}
            fresh={fresh}
            notThisShow={notThisShow}
            pairing={pairing}
            review={review}
            status={loaded}
            view={view}
          />
        </ManualSyncContext>
      </SyncStartContext>
    </ServiceProvider>
  );
}
