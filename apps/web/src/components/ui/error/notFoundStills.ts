import { NOT_FOUND_SCENE } from '@tvseri.es/constants';

import type { ErrorStill } from './stills';
import lost from './stills/lost.webp';
import stranger from './stills/stranger.webp';
import xfiles from './stills/xfiles.webp';

const [lostSpec, xfilesSpec, strangerSpec] = NOT_FOUND_SCENE.stills;

/** One of these per 404, picked once per cache period. */
export const NOT_FOUND_STILLS = [
  {
    credit: lostSpec.credit,
    ground: lostSpec.ground,
    headline: lostSpec.headline,
    id: lostSpec.id,
    image: lost,
    phonePosition: lostSpec.phonePosition,
    position: lostSpec.position,
    quote: lostSpec.quote,
  },
  {
    credit: xfilesSpec.credit,
    ground: xfilesSpec.ground,
    headline: xfilesSpec.headline,
    id: xfilesSpec.id,
    image: xfiles,
    phonePosition: xfilesSpec.phonePosition,
    position: xfilesSpec.position,
  },
  {
    credit: strangerSpec.credit,
    ground: strangerSpec.ground,
    headline: strangerSpec.headline,
    id: strangerSpec.id,
    image: stranger,
    phonePosition: strangerSpec.phonePosition,
    position: strangerSpec.position,
  },
] as const satisfies ReadonlyArray<ErrorStill & Readonly<{ headline: string }>>;

export type NotFoundStill = (typeof NOT_FOUND_STILLS)[number];
