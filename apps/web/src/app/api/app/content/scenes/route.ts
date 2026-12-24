import { createHash } from 'node:crypto';
import {
  cacheControlHeader,
  DATA_DOWN_SCENE,
  NOT_FOUND_SCENE,
  OFFLINE_SCENE,
  SIGN_IN_SCENE,
  UPDATE_SCENE,
} from '@tvseri.es/constants';

/**
 * Static Sign-In and error scenes for native apps (`GET /api/app/content/scenes`).
 * Zero-argument handler so Next prerenders it once at build time and serves it
 * straight from Vercel's Edge CDN with ETag revalidation and zero function runs.
 * Not an `appRoute`/`publicAppRoute` on purpose: their gate reads the request,
 * which a static prerender can't, and the app bundles these as its fallback.
 * The scenes' own fields the app doesn't read stay out; its contract test
 * holds them against `AppScenesSchema`.
 */
const SCENES = {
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
    stills: NOT_FOUND_SCENE.stills,
  },
  offline: {
    appBody: OFFLINE_SCENE.appBody,
    code: OFFLINE_SCENE.code,
    kicker: OFFLINE_SCENE.kicker,
    stills: OFFLINE_SCENE.stills,
  },
  signIn: SIGN_IN_SCENE,
  update: UPDATE_SCENE,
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
