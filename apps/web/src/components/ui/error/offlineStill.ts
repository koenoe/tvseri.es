import { OFFLINE_SCENE } from '@tvseri.es/constants';

import type { TestCard } from './stills';

/**
 * Offline: no still (it couldn't load), a CSS test card in its own
 * ground.
 */
export const TEST_CARD: TestCard = {
  ground: OFFLINE_SCENE.ground,
  id: OFFLINE_SCENE.id,
};
