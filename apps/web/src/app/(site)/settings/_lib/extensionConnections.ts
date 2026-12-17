import {
  CONNECTION_SERVICES,
  type ConnectionService,
} from '@tvseri.es/schemas';

import type { ServiceStatuses } from '@/lib/connections/connectedAppsLine';
import { rowSyncFacts } from '@/lib/connections/rowSync';

/**
 * One service as the extension shows it (`GET /settings/connections`): linked,
 * with its line in Your services' words; not linked; or null when its
 * status didn't load, so the extension keeps what it knew rather than guess
 */
export type ExtensionConnection =
  | null
  | Readonly<{ linked: false }>
  | Readonly<{
      linked: true;
      /** The line reads as a warning: something for the member to fix */
      problem: boolean;
      profile: string | null;
      words: string;
    }>;

export type ExtensionConnections = Readonly<{
  services: Readonly<Record<ConnectionService, ExtensionConnection>>;
}>;

/**
 * The signed-in member's services for the extension's popup and toolbar
 * icon, worded once, here, from the statuses the cards read. A line with a
 * moment (a manual-sync service's last sync) drops it: the extension has
 * no clock of the site's to word it with.
 */
export function extensionConnections(
  statuses: ServiceStatuses,
): ExtensionConnections {
  const facts = rowSyncFacts(statuses);
  const services = Object.fromEntries(
    CONNECTION_SERVICES.map((service): [string, ExtensionConnection] => {
      const fact = facts[service];
      if (!fact) {
        return [service, null];
      }
      if (!fact.linked) {
        return [service, { linked: false }];
      }
      return [
        service,
        {
          linked: true,
          problem: fact.tone === 'problem',
          profile: statuses[service]?.profileName ?? null,
          words:
            fact.at === undefined
              ? fact.words
              : `${fact.words.trimEnd()}${fact.after ?? ''}`,
        },
      ];
    }),
  ) as ExtensionConnections['services'];
  return { services };
}
