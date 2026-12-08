import { createHash } from 'node:crypto';
import { cacheControlHeader, ERROR_SCENES } from '@tvseri.es/constants';
import type { AppScenes } from '@tvseri.es/schemas';

/**
 * Static Sign-In and error scenes for native apps (`GET /api/app/content/scenes`).
 * Zero-argument handler so Next prerenders it once at build time and serves it
 * straight from Vercel's Edge CDN with ETag revalidation and zero function runs.
 */
const SCENES: AppScenes = {
  dataDown: {
    body: ERROR_SCENES.dataDown.body,
    code: ERROR_SCENES.dataDown.code,
    kicker: ERROR_SCENES.dataDown.kicker,
    still: { ...ERROR_SCENES.dataDown.still },
    title: ERROR_SCENES.dataDown.title,
  },
  forbidden: {
    body: ERROR_SCENES.forbidden.body,
    code: ERROR_SCENES.forbidden.code,
    kicker: ERROR_SCENES.forbidden.kicker,
    still: { ...ERROR_SCENES.forbidden.still },
    title: ERROR_SCENES.forbidden.title,
  },
  notFound: {
    body: ERROR_SCENES.notFound.body,
    bodyWithPick: ERROR_SCENES.notFound.bodyWithPick,
    code: ERROR_SCENES.notFound.code,
    kicker: ERROR_SCENES.notFound.kicker,
    stills: ERROR_SCENES.notFound.stills.map((still) => ({ ...still })),
  },
  offline: {
    body: ERROR_SCENES.offline.body,
    code: ERROR_SCENES.offline.code,
    ground: ERROR_SCENES.offline.ground,
    id: ERROR_SCENES.offline.id,
    kicker: ERROR_SCENES.offline.kicker,
    title: ERROR_SCENES.offline.title,
  },
  serverError: {
    body: ERROR_SCENES.serverError.body,
    code: ERROR_SCENES.serverError.code,
    kicker: ERROR_SCENES.serverError.kicker,
    still: { ...ERROR_SCENES.serverError.still },
    title: ERROR_SCENES.serverError.title,
  },
  signIn: {
    code: ERROR_SCENES.signIn.code,
    kicker: ERROR_SCENES.signIn.kicker,
    primaryAction: ERROR_SCENES.signIn.primaryAction,
    scenes: ERROR_SCENES.signIn.scenes.map((scene) => ({ ...scene })),
    secondaryAction: ERROR_SCENES.signIn.secondaryAction,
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
