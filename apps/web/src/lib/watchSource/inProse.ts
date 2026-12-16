import { CONNECTION_SERVICES } from '@tvseri.es/schemas';

import { APP_NAMES } from '@/components/brand/appNames';
import { andList, orList } from '@/lib/format/list';

/** The services a sync reads, in Connected apps' order: "Netflix, … and BBC iPlayer" */
export const SYNCED_SERVICES_IN_PROSE = andList(
  CONNECTION_SERVICES.map((service) => APP_NAMES[service]),
);

/**
 * Every app a history can come from, Plex last: "Netflix, …, iPlayer or
 * Plex". BBC drops out of iPlayer's name in this longer list.
 */
export const HISTORY_APPS_IN_PROSE = orList([
  ...CONNECTION_SERVICES.map((service) =>
    service === 'bbc' ? 'iPlayer' : APP_NAMES[service],
  ),
  APP_NAMES.plex,
]);
