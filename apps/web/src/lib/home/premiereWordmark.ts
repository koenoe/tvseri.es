import 'server-only';

import type { Premiere } from '@tvseri.es/schemas';

import {
  getNetworkDetails,
  networkWordmark,
} from '@/lib/discover/data/network';
import type { TileWordmark } from '@/lib/discover/hubTileModel';

/**
 * The wordmark of the lead's service, which its ticket alone draws; null
 * without a lead, a service or a readable logo (the ticket writes the name)
 */
export async function leadWordmark(
  premieres: ReadonlyArray<Premiere>,
): Promise<TileWordmark | null> {
  const network = premieres.find(({ lead }) => lead)?.series.network;
  return network ? networkWordmark(await getNetworkDetails(network.id)) : null;
}
