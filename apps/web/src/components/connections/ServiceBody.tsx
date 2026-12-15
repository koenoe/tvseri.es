'use client';

import type { ReactNode } from 'react';
import { isLive } from '@/lib/connections/appState';
import type { ServiceCardStatus } from '@/lib/connections/serviceCard';
import { type ServiceState, serviceLook } from '@/lib/connections/serviceState';
import type { ExtensionCheck } from '@/lib/extension/extension';
import ServiceConnectedBody from './ServiceConnectedBody';
import ServiceIdleBody from './ServiceIdleBody';
import ServiceReconnect from './ServiceReconnect';

export default function ServiceBody({
  activity,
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
  if (!status) {
    return (
      <>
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
