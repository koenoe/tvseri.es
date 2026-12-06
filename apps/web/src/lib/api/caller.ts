import 'server-only';

import { AsyncLocalStorage } from 'node:async_hooks';

import type { AppPlatform } from '@tvseri.es/schemas';

/**
 * Who the API is told a call comes from (`x-client-platform`,
 * `x-client-version`): its metrics count requests per platform and build,
 * which is how an old app build is retired. The web, unless a request runs
 * as a native app's (`asCaller`, from `appRoute` with the app's validated
 * headers).
 */
export type ApiCaller = Readonly<
  { platform: 'web' } | { platform: AppPlatform; version: string }
>;

const WEB: ApiCaller = { platform: 'web' };

const callers = new AsyncLocalStorage<ApiCaller>();

/** Runs `work` with every API call inside it made as `caller` */
export const asCaller = <T>(caller: ApiCaller, work: () => T): T =>
  callers.run(caller, work);

/** The caller of the API calls made now: the web outside `asCaller` */
export const currentCaller = (): ApiCaller => callers.getStore() ?? WEB;
