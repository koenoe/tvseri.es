import { CONNECTION_SERVICES } from '@tvseri.es/schemas';

import { APP_NAMES } from '@/components/brand/appNames';

/** "a, b and c" / "a, b or c" (no serial comma, as the copy writes it) */
const inProse = (names: ReadonlyArray<string>, last: 'and' | 'or') =>
  `${names.slice(0, -1).join(', ')} ${last} ${names.at(-1)}`;

/** The services a sync reads, in Connected apps' order: "Netflix, … and BBC iPlayer" */
export const SYNCED_SERVICES_IN_PROSE = inProse(
  CONNECTION_SERVICES.map((service) => APP_NAMES[service]),
  'and',
);

/**
 * Every app a history can come from, Plex last: "Netflix, …, iPlayer or
 * Plex". BBC drops out of iPlayer's name in this longer list.
 */
export const HISTORY_APPS_IN_PROSE = inProse(
  [
    ...CONNECTION_SERVICES.map((service) =>
      service === 'bbc' ? 'iPlayer' : APP_NAMES[service],
    ),
    APP_NAMES.plex,
  ],
  'or',
);
