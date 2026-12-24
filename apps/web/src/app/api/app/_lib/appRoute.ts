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
import { type AppTokenCheck, checkAppToken } from './integrity';

/**
 * The one door of the native apps: every `/api/app/*` handler is wrapped in
 * `appRoute` (the viewer's own answers) or `publicAppRoute` (what anyone
 * may read, signed in or not), which
 * 1. answers 426 to a build under the config's minimum for its platform
 *    (`x-client-platform`, `x-client-version`), before anything else, so a
 *    build too old to sign in still learns to update;
 * 2. checks the app token App Attest earned (`x-app-token`, `integrity.ts`)
 *    as the config's `integrity.mode` says: `off`, `report` (log, serve) or
 *    `enforce` (401 `IntegrityRequired`, before anything reaches an
 *    upstream); the attest routes and `/me` are exempt;
 * 3. reads the viewer from the Bearer token, the app's (`aud` `ios`) only:
 *    401 without one (`appRoute`; `publicAppRoute` needs none and hands its
 *    handler no viewer) or for a bad one, 503 when the keys can't be
 *    reached;
 * 4. runs the handler on the shared core (`answerFor`: a failed read is
 *    `failed`'s answer, an `AccountGone` passing through as the sign-out;
 *    a thrown `AppRefusal` is its code, `AppNotFound` a 404);
 * 5. answers its data `private, no-cache` with a weak ETag, and 304 without
 *    a body when the app already holds it; a public read, the same for
 *    everyone, is the CDN's for its life (`Vary` on the build), for a build
 *    the server knows (`storable`);
 * 6. adds `x-app-upgrade: recommended` under the recommended build.
 *
 * The handler's API calls go out as the app, with its validated platform
 * and build (`asCaller`), so the API's metrics count app builds.
 *
 * Never in the proxy's matcher: no cookie to refresh, and the app refreshes
 * its own tokens (`proxyMatcher.test.ts`).
 */

type BuildPlace = 'unsupported' | 'outdated' | 'current';

/** A build the app can run, and whether the config names it */
type PlacedBuild = Readonly<{
  caller: Extract<ApiCaller, { version: string }>;
  /** Within the config's range (minimum to recommended) */
  known: boolean;
  place: Exclude<BuildPlace, 'unsupported'>;
}>;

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
): Readonly<{ place: 'unsupported' }> | PlacedBuild {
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
    known: build <= recommended,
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
 * public read is the same for everyone (its handler never sees a viewer),
 * so the CDN keeps it for the life its answer names (`Cache-Control`)
 */
type Caching<Data> = Readonly<
  | { kind: 'private' }
  | { kind: 'public'; lifeOf: (data: Data) => string | Promise<string> }
>;

/**
 * A public read's CDN life: a `CACHE_HEADERS` profile, or a header the
 * answer names itself (one whose words name the day, or whose reads
 * failed, lives shorter)
 */
type PublicLife<Data> =
  keyof typeof CACHE_HEADERS | ((data: Data) => string | Promise<string>);

/**
 * What a public read's answer varies by: the build, whose 426 gate and
 * upgrade nudge a CDN must not hand to another build. Vercel's CDN adds
 * the request headers `Vary` names to the cache key, custom ones included
 * (vercel.com/docs/caching/cdn-cache, "Vary"). No `Authorization`: the
 * answer doesn't depend on it, and Vercel never stores an answer to a
 * request that carries one. No `x-app-token` either: it decides whether a
 * request is served, never what the answer is.
 *
 * The key is the raw header, so a script sending made-up builds would get a
 * cache entry per build. Only a build the server knows gets the CDN's life
 * (`storable`): one the config names, or one a genuine install sends (a
 * good app token). Any other build is answered the same, kept by no one.
 */
const PUBLIC_VARY = 'x-client-platform, x-client-version';

/**
 * The headers every app answer ends with. A read's answer (200, 304) may be
 * kept by the app's URL cache, revalidated every time, and a public read by
 * the CDN too; anything else, or a write's, is never kept.
 */
function finish(
  req: NextRequest,
  response: Response,
  build: BuildPlace,
  caching: Readonly<{ kind: 'private' | 'public' }>,
  /** The CDN life the answer named, for a public read the CDN may keep */
  life: string | null = null,
): Response {
  const revalidated =
    isRead(req) && (response.status === 200 || response.status === 304);
  response.headers.set(
    'Cache-Control',
    revalidated && caching.kind === 'public' && life
      ? life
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
 * Public answers built while one of their reads failed (a section left
 * empty, art missing). The handler marks the answer (`degradedIf`) and the
 * door gives it the outage life instead of its own: the CDN would otherwise
 * keep the gap for a day. An answer whose contract has a field for it (the
 * series' `degraded`) says so to the app as well.
 */
const degradedAnswers = new WeakSet<object>();

export function degradedIf<Data extends object>(
  answer: Data,
  degraded: boolean,
): Data {
  if (degraded) {
    degradedAnswers.add(answer);
  }
  return answer;
}

const isDegraded = (data: unknown): boolean =>
  typeof data === 'object' && data !== null && degradedAnswers.has(data);

/** A refusal thrown from inside a handler: `appError`'s answer, as it is */
export class AppRefusal extends Error {
  readonly code: AppError['error'];
  readonly status: number;

  constructor(code: AppError['error'], status: number) {
    super(code);
    this.name = 'AppRefusal';
    this.code = code;
    this.status = status;
  }
}

/**
 * What a handler throws when there is nothing at the path: no such series
 * (an adult one neither), season or episode, or an id that can't be one
 */
export class AppNotFound extends AppRefusal {
  constructor() {
    super('NotFound', 404);
  }
}

const refusalAsAnswer = (error: unknown): Response => {
  if (error instanceof AppRefusal) {
    return appError(error.code, error.status);
  }
  throw error;
};

/**
 * What an app handler gets: the viewer, the request, the route's context;
 * it returns the answer's data, or a refusal of its own (`appError`, or a
 * thrown `AppRefusal`)
 */
type AppHandler<Viewer, Context, Data = unknown> = (
  viewer: Viewer,
  req: NextRequest,
  context: Context,
) => Promise<Data | Response>;

type Door<Context> = (req: NextRequest, context: Context) => Promise<Response>;

/** Whether a door checks the app token (`exempt`: `/me`, the attest routes) */
type Integrity = 'gated' | 'exempt';

/** RFC 9110: a 401 names its scheme; the app token's is its own */
export const APP_TOKEN_CHALLENGE = 'AppToken realm="tvseri.es"';

/**
 * The app token gate, as the config's mode says. A request without a good
 * token is logged in `report` and `enforce` (one JSON line per request,
 * countable in the logs), and refused in `enforce`, so the app gets a new
 * token and asks again.
 */
function gate(
  req: NextRequest,
  mode: AppConfig['integrity']['mode'],
  token: AppTokenCheck,
  build: PlacedBuild,
): Response | null {
  if (mode === 'off' || token.kind === 'valid') {
    return null;
  }
  console.warn(
    JSON.stringify({
      build: build.caller.version,
      event: 'app-integrity',
      level: 'warn',
      mode,
      outcome: token.kind,
      path: req.nextUrl.pathname,
    }),
  );
  return mode === 'enforce'
    ? appError('IntegrityRequired', 401, {
        'WWW-Authenticate': APP_TOKEN_CHALLENGE,
      })
    : null;
}

/**
 * The door's one run: the build gate, the app token, the viewer, the
 * handler, the headers
 */
function door<Viewer extends ViewerContext | null, Context, Data>(
  viewerOf: (req: NextRequest) => Promise<Viewer | Response>,
  handler: AppHandler<Viewer, Context, Data>,
  caching: Caching<Data>,
  integrity: Integrity,
): Door<Context> {
  return async (req, context) => {
    const config = await readAppConfig();
    const build = placeBuild(config, req.headers);
    if (build.place === 'unsupported') {
      return finish(
        req,
        appError('UpgradeRequired', 426),
        build.place,
        caching,
      );
    }
    const token = await checkAppToken(req.headers);
    const refusal =
      integrity === 'gated'
        ? gate(req, config.integrity.mode, token, build)
        : null;
    if (refusal) {
      return finish(req, refusal, build.place, caching);
    }
    const storable = build.known || token.kind === 'valid';
    let life: string | null = null;
    // Every API call the handler makes goes out as this app and build
    const response = await asCaller(build.caller, async () =>
      answerFor(await viewerOf(req), (viewer) =>
        handler(viewer, req, context)
          .then(async (data) => {
            if (data instanceof Response) {
              return data;
            }
            life =
              caching.kind !== 'public' || !storable
                ? null
                : isDegraded(data)
                  ? CACHE_HEADERS.unavailable
                  : await caching.lifeOf(data);
            return answerData(req, data);
          })
          .catch(refusalAsAnswer),
      ),
    );
    return finish(req, response, build.place, caching, life);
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
  { integrity = 'gated' }: Readonly<{ integrity?: Integrity }> = {},
): Door<Context> => door(bearerSource, handler, { kind: 'private' }, integrity);

/**
 * A public read takes no viewer, but a token that comes with it must
 * still be good (401, so the app refreshes it; 503 while the keys are away)
 */
const tokenIfAny = async (req: NextRequest): Promise<null | Response> => {
  if (!req.headers.has('authorization')) {
    return null;
  }
  const found = await bearerSource(req);
  return found instanceof Response ? found : null;
};

/**
 * A door for what anyone may read (search, a series, its seasons): the app
 * works without an account, as the website does. The handler never sees a
 * viewer, so the answer is the same for everyone and the CDN keeps it for
 * `life`: a `CACHE_HEADERS` profile, or the header the answer names itself;
 * an answer marked `degradedIf` gets the outage life. The viewer's own parts
 * are `appRoute`s (`…/me`).
 *
 * @example
 * export const GET = publicAppRoute('short', async (req) => …);
 */
export const publicAppRoute = <Context, Data>(
  life: PublicLife<Data>,
  handler: (req: NextRequest, context: Context) => Promise<Data | Response>,
): Door<Context> =>
  door(
    tokenIfAny,
    (_none, req, context) => handler(req, context),
    {
      kind: 'public',
      lifeOf: typeof life === 'function' ? life : () => CACHE_HEADERS[life],
    },
    'gated',
  );

/**
 * A door for App Attest's own routes (`/api/app/attest/*`): no viewer, no
 * app token (they are how an app gets one), nothing kept. The build gate
 * still runs first.
 */
export const attestAppRoute = <Context, Data>(
  handler: (req: NextRequest) => Promise<Data | Response>,
): Door<Context> =>
  door(
    async () => null,
    (_none, req) => handler(req),
    { kind: 'private' },
    'exempt',
  );
