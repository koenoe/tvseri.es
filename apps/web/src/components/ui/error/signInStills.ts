import { SIGN_IN_SCENE } from '@tvseri.es/constants';
import type { StaticImageData } from 'next/image';

import type { ErrorStill } from './stills';
import andor from './stills/andor.webp';
import betterCallSaul from './stills/better-call-saul.webp';
import breakingBad from './stills/breaking-bad.webp';
import dark from './stills/dark.webp';
import madMen from './stills/mad-men.webp';
import severance from './stills/severance.webp';
import slowHorses from './stills/slow-horses.webp';
import sopranos from './stills/sopranos.webp';
import succession from './stills/succession.webp';
import tedLasso from './stills/ted-lasso.webp';
import theBear from './stills/the-bear.webp';
import twinPeaks from './stills/twin-peaks.webp';

type SceneId = (typeof SIGN_IN_SCENE.scenes)[number]['id'];

/**
 * Each scene's still, bundled like every error page's (the iOS app draws the
 * scenes' TMDB backdrops; these are those files, w1280 as WebP). Keyed by
 * every scene id, so a new scene can't ship without one.
 */
const STILLS: Readonly<Record<SceneId, StaticImageData>> = {
  andor,
  'better-call-saul': betterCallSaul,
  'breaking-bad': breakingBad,
  dark,
  'mad-men': madMen,
  severance,
  'slow-horses': slowHorses,
  sopranos,
  succession,
  'ted-lasso': tedLasso,
  'the-bear': theBear,
  'twin-peaks': twinPeaks,
};

/**
 * The 401's rotating scenes, the ones the iOS app's sign-in draws: still,
 * quote and credit. Their headlines and bodies stay the app's; the web's
 * words name the page (`signInNeededFor`).
 */
export const SIGN_IN_STILLS: ReadonlyArray<ErrorStill> =
  SIGN_IN_SCENE.scenes.map((scene) => ({
    credit: scene.credit,
    ground: scene.ground,
    id: scene.id,
    image: STILLS[scene.id],
    phonePosition: scene.phonePosition,
    position: scene.position,
    quote: scene.quote ?? undefined,
  }));
