import {
  CONNECTION_SERVICES,
  type ConnectionService,
  isManualSync,
} from '@tvseri.es/schemas';
import { connectionServiceOf } from '@tvseri.es/utils';

/**
 * The services that sync, in the order every place offers them: the
 * member's own first, in their order (Your services), then the fixed order.
 * `manual: false` leaves out the ones that sync only by hand (the welcome
 * never offers them).
 */
export function connectOrder(
  /** The member's services (Your services), in their order */
  list: ReadonlyArray<Readonly<{ id: number; name: string }>>,
  { manual = true }: Readonly<{ manual?: boolean }> = {},
): ReadonlyArray<ConnectionService> {
  const yours = list.flatMap((provider) => connectionServiceOf(provider) ?? []);
  const place = (service: ConnectionService) => {
    const at = yours.indexOf(service);
    return at === -1 ? yours.length + CONNECTION_SERVICES.indexOf(service) : at;
  };
  return CONNECTION_SERVICES.filter(
    (service) => manual || !isManualSync(service),
  ).sort((a, b) => place(a) - place(b));
}
