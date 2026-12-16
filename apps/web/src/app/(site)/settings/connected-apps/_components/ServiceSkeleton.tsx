import { type ConnectionService, isManualSync } from '@tvseri.es/schemas';
import AppHeaderGhost, {
  APP_CARD_GHOST_CLASS,
} from '@/components/connections/AppHeaderGhost';
import { MANUAL_SYNC_PILL } from '@/components/connections/ManualSyncPill';
import { connectedService } from '@/lib/connections/services';

/**
 * The header only, since the card starts closed. The status line is a ghost,
 * not "Not connected": the state is what's loading.
 */
export default function ServiceSkeleton({
  service,
}: Readonly<{ service: ConnectionService }>) {
  const { name } = connectedService(service);
  // No state pill: a card that turns out connected draws one in the same
  // row. A manual-sync service's fact is known already
  const pills: ReadonlyArray<string> = isManualSync(service)
    ? [MANUAL_SYNC_PILL]
    : [];
  return (
    <div aria-hidden="true" inert>
      <div className={APP_CARD_GHOST_CLASS}>
        <AppHeaderGhost name={name} pills={pills} />
      </div>
    </div>
  );
}
