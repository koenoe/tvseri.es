import { type AppConfigAnswer, SETUP_PARTS } from '@tvseri.es/schemas';

import { WELCOME_COPY } from '@/lib/welcome/copy';

import { readAppConfig } from '../_lib/appConfig';
import { publicAppRoute } from '../_lib/appRoute';

/**
 * The config record's copy for the app: its Settings rows that open the
 * website, and the ways in it offers (Apple native, the rest through the
 * auth server's pages). The same for everyone, so a public read; the build
 * gate stays the server's (the door's 426), never in the answer. Each entry
 * is rebuilt field by field so the answer holds only what the strict
 * contract names, in its order.
 */
export const GET = publicAppRoute(
  'config',
  async (): Promise<AppConfigAnswer> => {
    const { settings, signIn } = await readAppConfig();
    return {
      settings: {
        webLinks: settings.webLinks.map(({ id, path, subtitle, title }) => ({
          id,
          path,
          subtitle,
          title,
        })),
      },
      signIn: {
        others: signIn.others,
        title: signIn.title,
        ways: signIn.ways.map(({ detail, id, label }) => ({
          ...(detail && { detail }),
          id,
          label,
        })),
      },
      welcome: {
        failed: WELCOME_COPY.failed,
        failedBody: WELCOME_COPY.failedBody,
        later: WELCOME_COPY.actions.later,
        steps: [...SETUP_PARTS],
        tryAgain: WELCOME_COPY.tryAgain,
      },
    };
  },
);
