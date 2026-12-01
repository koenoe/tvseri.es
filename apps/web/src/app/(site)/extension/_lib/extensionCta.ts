import type { ConnectionService } from '@tvseri.es/schemas';

import { handles } from '@/lib/extension/extension';
import type { ExtensionPing } from '@/lib/extension/useExtension';

export type ExtensionCta =
  | Readonly<{ kind: 'checking' | 'missing' | 'unsupported' }>
  | Readonly<{ kind: 'installed'; version: string }>
  | Readonly<{ kind: 'outdated'; latest: string; version: string }>;

/**
 * Nudges an update only when the build is too old to connect (or, for a
 * manual-sync service, to sync) one of `services`, never just for being
 * behind `latest`: Chrome updates it itself.
 * `latest` is the Store's version; unknown (null), no update is named.
 */
export function extensionCta(
  ping: ExtensionPing,
  services: ReadonlyArray<ConnectionService>,
  latest: string | null,
): ExtensionCta {
  if (ping.state !== 'answered') {
    return { kind: ping.state };
  }
  const { found } = ping;
  if (!found) {
    return { kind: 'missing' };
  }
  const tooOld =
    latest !== null &&
    found.version !== latest &&
    services.some((service) => !handles(found, service));
  return tooOld
    ? { kind: 'outdated', latest, version: found.version }
    : { kind: 'installed', version: found.version };
}
