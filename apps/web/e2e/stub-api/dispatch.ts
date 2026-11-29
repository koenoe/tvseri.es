import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import type { StubRequest, StubResponse, StubRoute } from './types';

/** The query that tags a namespace's own copy of a fixture module (`server.ts`) */
export const NS_PARAM = 'stubns';
const INTERCEPT = '*';
const fixturesDir = path.join(import.meta.dirname, 'fixtures');

/**
 * Every fixture's routes, in file order, after every module's `intercept`
 * (an outage a spec switched on, `fixtures/__outage.ts`), which sees each
 * request of its namespace first. With a namespace, each module is that
 * namespace's own instance.
 */
export async function loadRoutes(namespace?: string): Promise<StubRoute[]> {
  const files = (await readdir(fixturesDir))
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .sort();
  const modules = await Promise.all(
    files.map(
      (file) =>
        import(
          `${pathToFileURL(path.join(fixturesDir, file)).href}${namespace ? `?${NS_PARAM}=${encodeURIComponent(namespace)}` : ''}`
        ) as Promise<{
          intercept?: StubRoute['handle'];
          routes?: readonly StubRoute[];
        }>,
    ),
  );
  return [
    ...modules.flatMap((module) =>
      module.intercept
        ? [{ handle: module.intercept, path: INTERCEPT } as const]
        : [],
    ),
    ...modules.flatMap((module) => module.routes ?? []),
  ];
}

function match(
  pattern: string,
  pathname: string,
): Record<string, string> | null {
  const expected = pattern.split('/');
  const actual = pathname.split('/');
  if (expected.length !== actual.length) {
    return null;
  }
  const params: Record<string, string> = {};
  for (const [index, segment] of expected.entries()) {
    const value = actual[index] ?? '';
    if (segment.startsWith(':')) {
      params[segment.slice(1)] = decodeURIComponent(value);
    } else if (segment !== value) {
      return null;
    }
  }
  return params;
}

/**
 * The first answer a matching route gives; a route that answers `undefined`
 * passes the request on (e.g. to a narrower fixture). `undefined`: no route
 * answered (the server's 404).
 */
export async function answer(
  routes: readonly StubRoute[],
  request: Omit<StubRequest, 'params'>,
): Promise<StubResponse | undefined> {
  for (const route of routes) {
    const intercepting = route.path === INTERCEPT;
    if (!intercepting && (route.method ?? 'GET') !== request.method) {
      continue;
    }
    const params = intercepting ? {} : match(route.path, request.path);
    if (!params) {
      continue;
    }
    const result = await route.handle({ ...request, params });
    if (result) {
      return result;
    }
  }
  return undefined;
}
