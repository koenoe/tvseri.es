import { SIGN_IN_SCENE } from '@tvseri.es/constants';
import type { StaticImageData } from 'next/image';

import type { ErrorStill } from './stills';
import severance from './stills/severance.webp';

/** A scene without a backdrop draws its bundled still, as the iOS app does */
const BUNDLED: ReadonlyMap<string, StaticImageData> = new Map([
  ['severance', severance],
]);

/**
 * The 401's rotating scenes, the ones the iOS app's sign-in draws: still,
 * quote and credit. Their headlines and bodies stay the app's; the web's
 * words name the page (`signInNeededFor`). A scene with neither a backdrop
 * nor a bundled still is left out of the rotation.
 */
export const SIGN_IN_STILLS: ReadonlyArray<ErrorStill> =
  SIGN_IN_SCENE.scenes.flatMap((scene) => {
    const image = scene.backdrop ?? BUNDLED.get(scene.id);
    if (!image) {
      return [];
    }
    return [
      {
        credit: scene.credit,
        ground: scene.ground,
        id: scene.id,
        image,
        phonePosition: scene.phonePosition,
        position: scene.position,
        quote: scene.quote ?? undefined,
      },
    ];
  });
