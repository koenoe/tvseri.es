import type { ConnectionService } from '@tvseri.es/schemas';

import { appleTvReader } from '@/lib/appletv/reader';
import { bbcReader } from '@/lib/bbc/reader';
import { hbomaxReader } from '@/lib/hbomax/reader';
import { netflixReader } from '@/lib/netflix/reader';
import { primeReader } from '@/lib/prime/reader';

import type { ServiceReader } from './reader';

/** A new service is one entry here */
export const READERS: Readonly<Record<ConnectionService, ServiceReader>> = {
  appletv: appleTvReader,
  bbc: bbcReader,
  hbomax: hbomaxReader,
  netflix: netflixReader,
  prime: primeReader,
};
