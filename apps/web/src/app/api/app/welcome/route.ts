import type { AppWelcome } from '@tvseri.es/schemas';
import { generateUsername } from '@tvseri.es/utils';

import { ApiError } from '@/lib/api/client';
import { resolveRegionFromHeaders } from '@/lib/geo';
import { readSetup } from '@/lib/welcome/account';
import { welcomeAnswer } from '@/lib/welcome/answer';
import { setupAnswer } from '@/lib/welcome/setup';
import { loadWelcomeTop } from '@/lib/welcome/suggestions';

import { appRoute } from '../_lib/appRoute';

/**
 * `GET /api/app/welcome`: the welcome after sign-up, as the web's page draws
 * it: every step's words, today's top series where the member is, their
 * username with others to offer, and where their setup stands. The grids
 * come page by page (`/welcome/suggestions`); services, the username check
 * and marks use the app's own routes, as the web's steps use the web's.
 */
export const GET = appRoute(async (viewer, req): Promise<AppWelcome> => {
  const user = await viewer.user();
  if (!user) {
    throw new ApiError(404, 'UserNotFound');
  }
  const providers = user.watchProviders ?? [];
  const region = resolveRegionFromHeaders(user, req.headers);
  const [status, top] = await Promise.all([
    readSetup(viewer.accessToken),
    loadWelcomeTop(providers, region),
  ]);
  return welcomeAnswer({
    generate: generateUsername,
    hasServices: providers.length > 0,
    region,
    setup: setupAnswer(status, { handle: user.username }),
    top,
    username: user.username,
  });
});
