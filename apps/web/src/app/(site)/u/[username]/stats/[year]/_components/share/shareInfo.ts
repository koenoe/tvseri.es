import 'server-only';

import type { StatsUser } from '@/lib/stats/loaders';
import { getCardData } from '../../_card/cardData';
import { cardDescription } from '../../_card/cardModel';
import { cardColour } from '../../_card/theme';
import type { ShareCard } from './shareCard';

/**
 * From the card's own (cached) data: the Colour swatch is the top of the card's
 * Colour ground, the description the card in words. Without the data the swatch
 * is the default blue. A read that throws (a 4xx) only costs the
 * description: Share sits in the year's header, which must not fail with it.
 */
export async function getShareCard(
  user: StatsUser,
  year: number,
  label: string,
): Promise<ShareCard> {
  const data = await getCardData(user.username, year).catch(
    () => 'unavailable' as const,
  );
  const ready = data !== 'unavailable' && data.status === 'ready';
  return {
    description: ready
      ? cardDescription(data.model)
      : `${user.username}’s ${year} on tvseri.es.`,
    label,
    swatch: cardColour(ready ? data.colour : null),
    username: user.username,
    year,
  };
}
