import type { ServiceCopy } from '@/lib/connections/serviceCopy';
import type { AppBrandLook } from '../brand';

/**
 * Everything on a service's card that differs per service: its look (the
 * tile and its colours) here, its words and where it signs in in the copy
 * every client reads (`SERVICE_COPY`). Adding a service is one of these
 * (./index.ts) plus an entry in the extension.
 */
export type ConnectedService = AppBrandLook & ServiceCopy;
