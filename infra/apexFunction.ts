import { cacheControlHeader } from '../packages/constants/src/cacheLife';

const ASSOCIATION_PATH = '/.well-known/apple-app-site-association';

/**
 * The apex's viewer-request function (`tvseri.es`, production only, its
 * own CloudFront distribution in infra/web.ts). Every path goes to www with
 * a 301, except Apple's association file: passkeys belong to the
 * registrable domain (one passkey for www, auth and the app) and a link
 * without www opens the app too, so the app names this host and Apple
 * fetches the file here, never following a redirect for it. Answered by the
 * function itself, so the apex needs no origin of its own; www serves the
 * same one (apps/web).
 */
export function buildApexFunction({
  association,
  site,
}: Readonly<{ association: object; site: string }>): string {
  const body = JSON.stringify(association);
  // As www's: Apple's own CDN keeps it too
  const cacheControl = cacheControlHeader('short');
  return `function handler(event) {
  if (event.request.uri === ${JSON.stringify(ASSOCIATION_PATH)}) {
    return {
      statusCode: 200,
      statusDescription: 'OK',
      headers: {
        'content-type': { value: 'application/json' },
        'cache-control': { value: ${JSON.stringify(cacheControl)} }
      },
      body: { encoding: 'text', data: ${JSON.stringify(body)} }
    };
  }
  return {
    statusCode: 301,
    statusDescription: 'Moved Permanently',
    headers: { location: { value: ${JSON.stringify(site)} + event.request.uri } }
  };
}`;
}
