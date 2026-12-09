import { DATA_DOWN_SCENE } from '@tvseri.es/constants';

import type { ErrorStill } from './stills';
import friends from './stills/friends.webp';

export const DATA_DOWN_STILL: ErrorStill = {
  credit: DATA_DOWN_SCENE.still.credit,
  ground: DATA_DOWN_SCENE.still.ground,
  id: DATA_DOWN_SCENE.still.id,
  image: friends,
  phonePosition: DATA_DOWN_SCENE.still.phonePosition,
  position: DATA_DOWN_SCENE.still.position,
  quote: DATA_DOWN_SCENE.still.quote,
};
