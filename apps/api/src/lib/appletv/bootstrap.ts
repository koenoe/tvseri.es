import * as v from 'valibot';

import { getText, parseJson, readFailure } from '@/lib/connections/http';
import type { ReadFailure } from '@/lib/connections/reader';

/**
 * Apple's TV API wants a developer token and a few query parameters (`utsk`,
 * `utscf`, the storefront, the API version) beside the member's token. All of
 * them are public: every visitor's copy of tv.apple.com carries the same in
 * its server data. Read from the live page on every link and every run
 * rather than kept: they rotate, and a stale developer token would make the
 * signed-in check refuse a good member token.
 */

/** The UK web app, as the members' own browsers load it */
const PAGE_URL = 'https://tv.apple.com/gb';

const SERVER_DATA =
  /<script[^>]*\bid="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/;

const ParamsSchema = v.record(v.string(), v.string());

const ConfigureSchema = v.object({
  data: v.object({
    configuration: v.object({
      applicationProps: v.object({
        requiredParamsMap: v.object({
          Default: v.pipe(
            ParamsSchema,
            v.check((params) => Boolean(params.utsk)),
          ),
          WithoutUtsk: ParamsSchema,
        }),
      }),
    }),
    configureParams: v.object({
      developerToken: v.pipe(v.string(), v.minLength(1)),
    }),
  }),
});

const PageSchema = v.object({ data: v.array(v.unknown()) });

export type Bootstrap = Readonly<{
  developerToken: string;
  /** Most routes want `utsk`; the signed-in check is one that doesn't */
  params: Readonly<{
    default: Readonly<Record<string, string>>;
    withoutUtsk: Readonly<Record<string, string>>;
  }>;
}>;

/** The page's bootstrap, or null when it no longer has one in this shape */
const parseBootstrap = (page: string): Bootstrap | null => {
  const json = SERVER_DATA.exec(page)?.[1];
  const parsed = json ? v.safeParse(PageSchema, parseJson(json)) : null;
  if (!parsed?.success) {
    return null;
  }
  for (const entry of parsed.output.data) {
    const configure = v.safeParse(ConfigureSchema, entry);
    if (configure.success) {
      const { configuration, configureParams } = configure.output.data;
      const { Default, WithoutUtsk } =
        configuration.applicationProps.requiredParamsMap;
      return {
        developerToken: configureParams.developerToken,
        params: { default: Default, withoutUtsk: WithoutUtsk },
      };
    }
  }
  return null;
};

/** Apple's own site only */
const appleOnly = (location: URL) =>
  location.protocol === 'https:' && location.hostname === 'tv.apple.com'
    ? ('follow' as const)
    : readFailure('changed');

export const readBootstrap = async (): Promise<
  (Bootstrap & Readonly<{ ok: true }>) | ReadFailure
> => {
  // No session goes with it: the page is the same for everyone, so its
  // refusal is a block on us, never a member signed out
  const page = await getText(
    PAGE_URL,
    { accept: 'text/html' },
    { redirect: appleOnly, signedOutOn: [] },
  );
  if (!page.ok) {
    return page;
  }
  const bootstrap = parseBootstrap(page.text);
  return bootstrap ? { ...bootstrap, ok: true } : readFailure('changed');
};
