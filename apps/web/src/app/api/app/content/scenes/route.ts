import { createHash } from 'node:crypto';
import {
  cacheControlHeader,
  DATA_DOWN_SCENE,
  NOT_FOUND_SCENE,
  OFFLINE_SCENE,
  SIGN_IN_SCENE,
  UPDATE_SCENE,
} from '@tvseri.es/constants';
import type { AppScenes } from '@tvseri.es/schemas';

/**
 * Static Sign-In and error scenes for native apps (`GET /api/app/content/scenes`).
 * Zero-argument handler so Next prerenders it once at build time and serves it
 * straight from Vercel's Edge CDN with ETag revalidation and zero function runs.
 * Not an `appRoute`/`publicAppRoute` on purpose: their gate reads the request,
 * which a static prerender can't, and the app bundles these as its fallback.
 */
const SCENES: AppScenes = {
  dataDown: {
    body: DATA_DOWN_SCENE.body,
    code: DATA_DOWN_SCENE.code,
    kicker: DATA_DOWN_SCENE.kicker,
    still: {
      credit: DATA_DOWN_SCENE.still.credit,
      ground: DATA_DOWN_SCENE.still.ground,
      quote: DATA_DOWN_SCENE.still.quote,
    },
    title: DATA_DOWN_SCENE.title,
  },
  notFound: {
    body: NOT_FOUND_SCENE.body,
    code: NOT_FOUND_SCENE.code,
    kicker: NOT_FOUND_SCENE.kicker,
    stills: NOT_FOUND_SCENE.stills.map((still) => ({ ...still })),
  },
  offline: {
    appBody: OFFLINE_SCENE.appBody,
    code: OFFLINE_SCENE.code,
    kicker: OFFLINE_SCENE.kicker,
    stills: OFFLINE_SCENE.stills.map((still) => ({ ...still })),
  },
  signIn: {
    code: SIGN_IN_SCENE.code,
    kicker: SIGN_IN_SCENE.kicker,
    scenes: SIGN_IN_SCENE.scenes.map((scene) => ({ ...scene })),
    secondaryAction: SIGN_IN_SCENE.secondaryAction,
  },
  update: {
    action: UPDATE_SCENE.action,
    body: UPDATE_SCENE.body,
    code: UPDATE_SCENE.code,
    kicker: UPDATE_SCENE.kicker,
    stills: UPDATE_SCENE.stills.map((still) => ({ ...still })),
  },
};

const BODY = JSON.stringify(SCENES);
const ETAG = `W/"${createHash('sha256').update(BODY).digest('base64url')}"`;

export function GET(): Response {
  return new Response(BODY, {
    headers: {
      'Cache-Control': cacheControlHeader('short'),
      'Content-Type': 'application/json',
      ETag: ETAG,
    },
  });
}
