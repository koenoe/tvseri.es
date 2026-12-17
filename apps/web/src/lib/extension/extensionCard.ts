import {
  CONNECTION_SERVICES,
  type ConnectionService,
} from '@tvseri.es/schemas';

import { handles } from './extension';
import type { ExtensionPing } from './useExtension';

/**
 * The rail's extension card (`passes-spec` §1.6): one card for the page,
 * from the page-wide ping. `outdated` names the first service the installed
 * build can't take, as each service's own check (`useExtension`) would.
 */
export type ExtensionCardState =
  | Readonly<{ kind: 'checking' }>
  | Readonly<{ kind: 'unsupported' }>
  | Readonly<{ kind: 'missing' }>
  | Readonly<{
      kind: 'outdated';
      service: ConnectionService;
      version: string;
    }>
  | Readonly<{ kind: 'present'; version: string }>;

/** `services`: the ones the page offers, in its order (every one by default) */
export function extensionCardState(
  ping: ExtensionPing,
  services: ReadonlyArray<ConnectionService> = CONNECTION_SERVICES,
): ExtensionCardState {
  if (ping.state !== 'answered') {
    return { kind: ping.state };
  }
  const { found } = ping;
  if (!found) {
    return { kind: 'missing' };
  }
  const service = services.find((each) => !handles(found, each));
  return service
    ? { kind: 'outdated', service, version: found.version }
    : { kind: 'present', version: found.version };
}
