import type { ConnectionService } from '@tvseri.es/schemas';

import { connectedService } from '../../_lib/services';
import AppRowGhost from './AppRowGhost';

/**
 * A service's row while its status loads: shut, as every row starts. The
 * status line is a ghost, not "Not connected": the state is what's
 * loading.
 */
export default function ServiceSkeleton({
  service,
}: Readonly<{ service: ConnectionService }>) {
  return <AppRowGhost name={connectedService(service).name} />;
}
