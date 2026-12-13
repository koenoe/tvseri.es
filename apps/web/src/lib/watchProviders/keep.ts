import type { ConnectionService, WatchProvider } from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, connectionServiceOf } from '@tvseri.es/utils';

/**
 * The member's services with `service` back in its list: at `at`, the place
 * it left (0-based), or the end if the list got shorter since. Never twice:
 * null when a provider of that service is already in, as another device may
 * have put it back. Undo of Disconnect's "Also remove … from Your services",
 * on the web and in the app.
 */
export function withServiceKept(
  list: ReadonlyArray<WatchProvider>,
  service: ConnectionService,
  at: number,
): ReadonlyArray<WatchProvider> | null {
  if (list.some((provider) => connectionServiceOf(provider) === service)) {
    return null;
  }
  const back = [...list];
  back.splice(
    Math.min(at, back.length),
    0,
    CONNECTION_PROVIDERS[service] as WatchProvider,
  );
  return back;
}
