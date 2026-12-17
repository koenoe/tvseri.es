import {
  CONNECTION_SERVICES,
  type ConnectionService,
  type ConnectionSummary,
} from '@tvseri.es/schemas';
import { connectionServiceOf } from '@tvseri.es/utils';

/**
 * A member's links in Connected apps' order: Your services' first, as they
 * ordered them, then the rest in the services' own order. Home's sync note
 * and first-sync strip pick the first of several by it.
 */
export const orderConnections = (
  connections: ReadonlyArray<ConnectionSummary>,
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
): ReadonlyArray<ConnectionSummary> => {
  const yours = providers.flatMap(
    (provider) => connectionServiceOf(provider) ?? [],
  );
  const rank = (service: ConnectionService) => {
    const at = yours.indexOf(service);
    return at === -1 ? yours.length + CONNECTION_SERVICES.indexOf(service) : at;
  };
  return [...connections].sort((a, b) => rank(a.service) - rank(b.service));
};
