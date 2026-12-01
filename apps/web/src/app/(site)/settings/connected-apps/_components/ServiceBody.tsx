'use client';

import type { ReactNode } from 'react';
import type { ExtensionCheck } from '@/lib/extension/extension';
import { isLive } from '../_lib/appState';
import type { ServiceCardStatus } from '../_lib/serviceCard';
import { type ServiceState, serviceLook } from '../_lib/serviceState';
import ServiceConnectedBody from './ServiceConnectedBody';
import ServiceIdleBody from './ServiceIdleBody';
import ServiceReconnect from './ServiceReconnect';

/**
 * The open service card's body when no code is on screen: Connect before a
 * link, else the connected body (led by Connect again once the service signed
 * the session out).
 */
export default function ServiceBody({
  activity,
  ended,
  syncNow,
  extension,
  onConnect,
  notThisShow,
  onDisconnected,
  pending,
  review,
  state,
  status,
}: Readonly<{
  activity: ReactNode;
  /** Why the last code left by itself (cancelled in the extension, replaced) */
  ended: string | null;
  syncNow: boolean;
  extension: ExtensionCheck;
  onConnect: () => void;
  /** The titles later syncs won't match: kept across a Disconnect */
  notThisShow: ReactNode;
  onDisconnected: () => void;
  /** A code is being minted */
  pending: boolean;
  review: ReactNode;
  state: ServiceState;
  /** The link's status; null before one */
  status: ServiceCardStatus | null;
}>) {
  // Said once, above Connect: the row went back to it by itself
  const endedLine = ended ? (
    <p className="text-meta text-white/80" role="status">
      {ended}
    </p>
  ) : null;
  if (!status) {
    return (
      <>
        {endedLine}
        <ServiceIdleBody
          extension={extension}
          onConnect={onConnect}
          pending={pending}
        />
        {notThisShow}
      </>
    );
  }
  const reconnecting = state === 'signed-out';
  const live = isLive(serviceLook(state));
  return (
    <>
      {endedLine}
      {reconnecting ? (
        <ServiceReconnect
          extension={extension}
          onConnect={onConnect}
          pending={pending}
        />
      ) : null}
      <ServiceConnectedBody
        activity={activity}
        live={live}
        notThisShow={notThisShow}
        onDisconnected={onDisconnected}
        reconnecting={reconnecting}
        review={review}
        status={status}
        syncNow={syncNow}
      />
    </>
  );
}
