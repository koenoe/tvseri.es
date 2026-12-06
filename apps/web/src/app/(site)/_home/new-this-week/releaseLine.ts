import type { NewRelease } from '@tvseri.es/schemas';

import { premiereLabel } from '@/components/ticket/ticketText';
import { formatAirDayMonth } from '@/lib/format/airDate';

/**
 * What premiered when, in the premiere tickets' words ("Series premiere ·
 * Dec 1", "Season 3 premiere · Dec 1"): the lead tile's pink line and the
 * app's
 */
export const releaseLine = (release: NewRelease): string =>
  `${premiereLabel(release.kind === 'new-series' ? null : release.seasonNumber)} · ${formatAirDayMonth(release.date)}`;
