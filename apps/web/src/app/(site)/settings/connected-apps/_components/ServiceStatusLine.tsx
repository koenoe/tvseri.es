import CrossFade from '@/components/motion/CrossFade';
import { STATE_DOT } from '@/lib/connections/appState';
import {
  type ServiceState,
  serviceLook,
  serviceStatusText,
} from '@/lib/connections/serviceState';
import AppStatus from '../../_components/AppStatus';
import LocalMoment from '../../_components/LocalMoment';
import { useConnectedService } from './ServiceContext';
import { STATUS_GHOST } from './StatusGhost';

export default function ServiceStatusLine({
  lastSyncedAt,
  profile,
  state,
  stopped,
}: Readonly<{
  lastSyncedAt: number | null;
  profile: string | null;
  state: ServiceState;
  /** The last run stopped: the line agrees with the Sync stopped pill */
  stopped: boolean;
}>) {
  const service = useConnectedService();
  const live = state === 'on';
  // White only while it syncs as it should
  const syncing = live && !stopped;
  const dot = STATE_DOT[serviceLook(state)];
  // Until the browser is known, a line: "Not connected" could turn out to be
  // "Not available in this browser"
  const line =
    state === 'checking' ? (
      STATUS_GHOST
    ) : (
      <AppStatus
        brand={service.id}
        dot={dot}
        tone={syncing ? 'strong' : 'quiet'}
      >
        {serviceStatusText(service, state, profile, stopped)}
        {live && lastSyncedAt !== null ? (
          <LocalMoment at={lastSyncedAt} style="at" />
        ) : null}
      </AppStatus>
    );
  const key = stopped ? `${state}-stopped` : state;
  return <CrossFade swapKey={key}>{line}</CrossFade>;
}
