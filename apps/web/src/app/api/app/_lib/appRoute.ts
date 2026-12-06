import 'server-only';

import {
  type AppConfig,
  type AppError,
  AppPlatformSchema,
} from '@tvseri.es/schemas';
import type { NextRequest } from 'next/server';
import * as v from 'valibot';

import {
  answerFor,
  PRIVATE_CACHE_CONTROL,
  privateJson,
} from '@/app/api/_lib/answers';
import { CACHE_HEADERS } from '@/app/api/cacheHeaders';
import { readBearer } from '@/auth/bearer';
import { bearerViewer, type ViewerContext } from '@/auth/viewerContext';
import { type ApiCaller, asCaller } from '@/lib/api/caller';

import { readAppConfig } from './appConfig';

/**
 * The one door of the native apps: every `/api/app/*` handler is wrapped in
 * `appRoute` (the viewer's own answers) or `publicAppRoute` (what anyone
 * may read, signed in or not), which
 * 1. answers 426 to a build under the config's minimum for its platform
 *    (`x-client-platform`, `x-client-version`), before anything else, so a
 *    build too old to sign in still learns to update;
 * 2. reads the viewer from the Bearer token, the app's (`aud` `ios`) only:
 *    401 without one (`appRoute`; `publicAppRoute` reads on signed out) or
 *    for a bad one, 503 when the keys can't be reached;
 * 3. runs the handler on the shared core (`answerFor`: a failed read is
 *    `failed`'s answer, an `AccountGone` passing through as the sign-out;
 *    `AppNotFound` is a 404);
 * 4. answers its data `private, no-cache` with a weak ETag, and 304 without
 *    a body when the app already holds it; a signed-out public read is
 *    the CDN's for its life (`Vary` on the token and the build);
 * 5. adds `x-app-upgrade: recommended` under the recommended build.
 *
 * The handler's API calls go out as the app, with its validated platform
 * and build (`asCaller`), so the API's metrics count app builds.
 *
 * Never in the proxy's matcher: no cookie to refresh, and the app refreshes
 * its own tokens (`proxyMatcher.test.ts`).
 */

type BuildPlace = 'unsupported' | 'outdated' | 'current';

/** A build number as the app sends it: digits, no leading zero */
const BUILD = /^[1-9]\d{0,9}$/;

/**
 * The app the request comes from, and where its build sits in its
 * platform's range. A client the config can't place (no platform it knows,
 * no build number) can't be trusted to read the contract, so it is under
 * the minimum too.
 */
function placeBuild(
  config: AppConfig,
  headers: Headers,
):
  | Readonly<{ place: 'unsupported' }>
  | Readonly<{
      caller: ApiCaller;
      place: Exclude<BuildPlace, 'unsupported'>;
    }> {
  const platform = v.safeParse(
    AppPlatformSchema,
    headers.get('x-client-platform'),
  );
  const version = headers.get('x-client-version') ?? '';
  if (!platform.success || !BUILD.test(version)) {
    return { place: 'unsupported' };
  }
  const build = Number(version);
  const { minimum, recommended } = config.builds[platform.output];
  if (build < minimum) {
    return { place: 'unsupported' };
  }
  return {
    caller: { platform: platform.output, version },
    place: build < recommended ? 'outdated' : 'current',
  };
}

/**
 * A refusal a handler answers itself (a 400 with its code): returned in
 * place of data, it goes out as it is
 */
export const appError = (
  error: AppError['error'],
  status: number,
  headers: Readonly<Record<string, string>> = {},
): Response => {
  const response = privateJson({ error }, status);
  for (const [name, value] of Object.entries(headers)) {
    response.headers.set(name, value);
  }
  return response;
};

/** RFC 6750: every 401 says how to authenticate; a bad token says so too */
const REALM = 'Bearer realm="tvseri.es"';
const INVALID_TOKEN = `${REALM}, error="invalid_token"`;

/** The same pause the proxy asks for when the auth server is away */
const RETRY_AFTER_SECONDS = '5';

async function bearerSource(
  req: NextRequest,
): Promise<ViewerContext | Response> {
  const found = await readBearer(req);
  switch (found.kind) {
    case 'viewer':
      return bearerViewer(found.viewer);
    case 'missing':
      return appError('Unauthorized', 401, { 'WWW-Authenticate': REALM });
    case 'refused':
      return appError('Unauthorized', 401, {
        'WWW-Authenticate': INVALID_TOKEN,
      });
    case 'unavailable':
      return appError('Unavailable', 503, {
        'Retry-After': RETRY_AFTER_SECONDS,
      });
  }
}

/** A weak tag: equal JSON, equal tag (Vercel may re-encode the bytes) */
async function etagOf(body: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(body),
  );
  return `W/"${Buffer.from(digest).toString('base64url')}"`;
}

const opaqueTag = (tag: string) => tag.trim().replace(/^W\//, '');

/** `If-None-Match`'s weak comparison (RFC 9110 13.1.2), lists and `*` included */
function holdsAlready(ifNoneMatch: string | null, etag: string): boolean {
  if (!ifNoneMatch) {
    return false;
  }
  if (ifNoneMatch.trim() === '*') {
    return true;
  }
  const own = opaqueTag(etag);
  return ifNoneMatch.split(',').some((tag) => opaqueTag(tag) === own);
}

const isRead = (req: NextRequest) =>
  req.method === 'GET' || req.method === 'HEAD';

/** The handler's data as JSON; a read gets its ETag, or a 304 when it matches */
async function answerData(req: NextRequest, data: unknown): Promise<Response> {
  const body = JSON.stringify(data);
  if (!isRead(req)) {
    return new Response(body, {
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const etag = await etagOf(body);
  if (holdsAlready(req.headers.get('if-none-match'), etag)) {
    return new Response(null, { headers: { ETag: etag }, status: 304 });
  }
  return new Response(body, {
    headers: { 'Content-Type': 'application/json', ETag: etag },
  });
}

/**
 * How a door caches its reads: `private` for the viewer's own answers; a
 * public read is kept by the CDN for its life, but only when the request
 * carries no token (the same answer for everyone)
 */
type Caching = Readonly<
  { kind: 'private' } | { kind: 'public'; life: keyof typeof CACHE_HEADERS }
>;

/**
 * What a public read's answer varies by: the token (signed in, it is the
 * viewer's own and never shared), and the build (the 426 gate and the
 * upgrade nudge), so a CDN never hands one request's answer to another kind
 */
const PUBLIC_VARY = 'Authorization, x-client-platform, x-client-version';

/**
 * The headers every app answer ends with. A read's answer (200, 304) may be
 * kept by the app's URL cache, revalidated every time, and a signed-out
 * public read by the CDN too; anything else, or a write's, is never kept.
 */
function finish(
  req: NextRequest,
  response: Response,
  build: BuildPlace,
  caching: Caching,
): Response {
  const revalidated =
    isRead(req) && (response.status === 200 || response.status === 304);
  const shared =
    revalidated &&
    caching.kind === 'public' &&
    !req.headers.has('authorization');
  response.headers.set(
    'Cache-Control',
    shared && caching.kind === 'public'
      ? CACHE_HEADERS[caching.life]
      : revalidated
        ? 'private, no-cache'
        : PRIVATE_CACHE_CONTROL,
  );
  if (caching.kind === 'public') {
    response.headers.set('Vary', PUBLIC_VARY);
  }
  // A 401 the API gave (`failed`: `AccountGone`, a token it refused)
  if (response.status === 401 && !response.headers.has('WWW-Authenticate')) {
    response.headers.set('WWW-Authenticate', INVALID_TOKEN);
  }
  if (build === 'outdated') {
    response.headers.set('x-app-upgrade', 'recommended');
  }
  return response;
}

/**
 * What a handler throws when there is nothing at the path: no such series
 * (an adult one neither), season or episode, or an id that can't be one
 */
export class AppNotFound extends Error {
  constructor() {
    super('Not found');
    this.name = 'AppNotFound';
  }
}

const notFoundAsAnswer = (error: unknown): Response => {
  if (error instanceof AppNotFound) {
    return appError('NotFound', 404);
  }
  throw error;
};

/**
 * What an app handler gets: the viewer, the request, the route's context;
 * it returns the answer's data, or a refusal of its own (`appError`)
 */
type AppHandler<Viewer, Context> = (
  viewer: Viewer,
  req: NextRequest,
  context: Context,
) => Promise<unknown>;

type Door<Context> = (req: NextRequest, context: Context) => Promise<Response>;

/** The door's one run: the build gate, the viewer, the handler, the headers */
function door<Viewer extends ViewerContext | null, Context>(
  viewerOf: (req: NextRequest) => Promise<Viewer | Response>,
  handler: AppHandler<Viewer, Context>,
  caching: Caching,
): Door<Context> {
  return async (req, context) => {
    const build = placeBuild(await readAppConfig(), req.headers);
    if (build.place === 'unsupported') {
      return finish(
        req,
        appError('UpgradeRequired', 426),
        build.place,
        caching,
      );
    }
    // Every API call the handler makes goes out as this app and build
    const response = await asCaller(build.caller, async () =>
      answerFor(await viewerOf(req), (viewer) =>
        handler(viewer, req, context)
          .then((data) =>
            data instanceof Response ? data : answerData(req, data),
          )
          .catch(notFoundAsAnswer),
      ),
    );
    return finish(req, response, build.place, caching);
  };
}

/**
 * A door for the viewer's own answers: a token is required.
 *
 * @example
 * export const GET = appRoute(async (viewer) => answerMe(viewer));
 */
export const appRoute = <Context>(
  handler: AppHandler<ViewerContext, Context>,
): Door<Context> => door(bearerSource, handler, { kind: 'private' });

/**
 * Without an Authorization header, no viewer: a signed-out read
 * (the app works without an account, as the website does)
 */
const optionalBearer = (
  req: NextRequest,
): Promise<ViewerContext | null | Response> =>
  req.headers.has('authorization') ? bearerSource(req) : Promise.resolve(null);

/**
 * A door for what anyone may read (search, a series, its seasons): signed
 * out (no Authorization header) the handler gets no viewer and the answer
 * is the same for everyone, so the CDN keeps it for `life`; a token that is
 * there must still be good (401, so the app refreshes it), and the answer
 * is then the viewer's, private. `Vary` keeps the two apart.
 *
 * @example
 * export const GET = publicAppRoute('short', async (viewer, req) => …);
 */
export const publicAppRoute = <Context>(
  life: keyof typeof CACHE_HEADERS,
  handler: AppHandler<ViewerContext | null, Context>,
): Door<Context> => door(optionalBearer, handler, { kind: 'public', life });
