import { FORBIDDEN_SCENE } from '@tvseri.es/constants';

import type { ErrorStill } from './stills';
import severance from './stills/severance.webp';

/** 403 (admins only): Severance, no quote. */
export const FORBIDDEN_STILL: ErrorStill = {
  credit: FORBIDDEN_SCENE.still.credit,
  ground: FORBIDDEN_SCENE.still.ground,
  id: FORBIDDEN_SCENE.still.id,
  image: severance,
  phonePosition: FORBIDDEN_SCENE.still.phonePosition,
  position: FORBIDDEN_SCENE.still.position,
};
