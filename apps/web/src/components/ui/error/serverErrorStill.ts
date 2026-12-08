import { SERVER_ERROR_SCENE } from '@tvseri.es/constants';

import type { ErrorStill } from './stills';
import itcrowd from './stills/itcrowd.webp';

/** 500: “Have you tried turning it off and on again?” */
export const SERVER_ERROR_STILL: ErrorStill = {
  credit: SERVER_ERROR_SCENE.still.credit,
  ground: SERVER_ERROR_SCENE.still.ground,
  id: SERVER_ERROR_SCENE.still.id,
  image: itcrowd,
  phonePosition: SERVER_ERROR_SCENE.still.phonePosition,
  position: SERVER_ERROR_SCENE.still.position,
};
