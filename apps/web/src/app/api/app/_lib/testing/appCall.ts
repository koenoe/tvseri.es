// before the fixtures below: their image URLs are fixed when first evaluated
import './stubImages';

import { NextRequest } from 'next/server';
import { vi } from 'vitest';

import { VIEWERS } from '../../../../../../e2e/stub-api/fixtures/show/store.ts';
import {
  stubApiFetch,
  stubToken,
} from '../../../../../../e2e/stub-api/inProcess.ts';

/** The stub API's "today" (`e2e/stub-api/README.md`): its airing dates are around it */
const STUB_TODAY = Date.UTC(2026, 10, 12, 12);

/**
 * The auth server's verify as the tests fake it: every token is the `ios`
 * app's, for the viewer the stub token names (`stubToken`)
 */
export function verifyStubToken(_subjects: unknown, token: string) {
  const [, payload = ''] = token.split('.');
  const { properties } = JSON.parse(
    Buffer.from(payload, 'base64url').toString(),
  ) as { properties: { id: string } };
  return Promise.resolve({
    aud: 'ios',
    subject: { properties: { id: properties.id, role: 'user' }, type: 'user' },
  });
}

/**
 * Before each test of an app handler: the API is the stub in-process, and
 * the clock is the stub's today (absolute words don't move with it; the
 * pinned test clock is years away from the stub's airing dates)
 */
export async function useStubApi(): Promise<void> {
  vi.stubEnv('API_URL', 'https://api.test');
  vi.stubEnv('API_KEY', 'stub');
  // the stub's images as URLs, as the fixtures' real answers carry them
  // (before `stubApiFetch` loads routes whose fixtures evaluate `img()` once)
  vi.stubEnv('STUB_ASSETS_URL', 'https://assets.test');
  const fetchStub = await stubApiFetch();
  vi.stubGlobal('fetch', vi.fn(fetchStub));
  vi.useFakeTimers({ now: STUB_TODAY, toFake: ['Date'] });
}

type Call = Readonly<{
  /** Optional JSON request body for POST/DELETE tests */
  body?: string;
  /** The viewer (default `alex`); null signed out, no Authorization header */
  viewer?: string | null;
  ifNoneMatch?: string;
  method?: string;
}>;

/** The app's request to `/api/app<path>`: a viewer's token (or none), build 1, a phone in the UK */
export const appRequest = (
  path: string,
  { body, ifNoneMatch, method = 'GET', viewer = VIEWERS.alex.id }: Call = {},
): NextRequest =>
  new NextRequest(`https://www.tvseri.es/api/app${path}`, {
    body,
    headers: {
      ...(viewer === null
        ? {}
        : { authorization: `Bearer ${stubToken(viewer)}` }),
      ...(body ? { 'content-type': 'application/json' } : {}),
      'x-client-platform': 'ios',
      'x-client-version': '1',
      'x-vercel-ip-country': 'GB',
      ...(ifNoneMatch ? { 'if-none-match': ifNoneMatch } : {}),
    },
    method,
  });

const isAt = (paths: ReadonlyArray<string | RegExp>, pathname: string) =>
  paths.some((path) =>
    typeof path === 'string' ? pathname === path : path.test(pathname),
  );

/**
 * The API's answer at these paths from now on in this test (a route the stub
 * has no fixture for: a link, a sync); every other read is still the stub's.
 * `answer` gets the request as the API sees it.
 */
export function answerApiReads(
  paths: ReadonlyArray<string | RegExp>,
  answer: (
    request: Readonly<{
      body: unknown;
      /** The request's headers, as the API sees them */
      headers: Headers;
      method: string;
      pathname: string;
      query: URLSearchParams;
    }>,
  ) => Response | Promise<Response>,
): void {
  const stub = vi.mocked(fetch).getMockImplementation();
  vi.mocked(fetch).mockImplementation((input, init) => {
    const url = new URL(String(input));
    if (!isAt(paths, url.pathname)) {
      return stub?.(input, init) ?? Promise.reject(new Error('no stub'));
    }
    return Promise.resolve(
      answer({
        body:
          typeof init?.body === 'string'
            ? (JSON.parse(init.body) as unknown)
            : undefined,
        headers: new Headers(init?.headers),
        method: init?.method ?? 'GET',
        pathname: url.pathname,
        query: url.searchParams,
      }),
    );
  });
}

/** The API's refusal of a member whose account is being deleted */
export const accountGone = (): Response =>
  Response.json({ message: 'AccountGone' }, { status: 401 });

/** What the stub answers at this path from now on in this test, changed */
export function changeApiAnswer(
  path: string | RegExp,
  change: (body: unknown) => unknown,
): void {
  const stub = vi.mocked(fetch).getMockImplementation();
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const res = await (stub?.(input, init) ??
      Promise.reject(new Error('no stub')));
    return isAt([path], new URL(String(input)).pathname)
      ? Response.json(change(await res.json()))
      : res;
  });
}

/** A route's context as Next passes it: its params, as a promise */
export const paramsOf = <P extends Record<string, string>>(params: P) => ({
  params: Promise.resolve(params),
});

/**
 * The API's reads at these paths answer 503 from now on in this test (an
 * upstream outage); every other read is still the stub's. A string is the
 * API's own path (`/me/overview`), a pattern matches the path.
 */
export const failApiReads = (...paths: ReadonlyArray<string | RegExp>): void =>
  answerApiReads(paths, () =>
    Response.json({ message: 'Service Unavailable' }, { status: 503 }),
  );
