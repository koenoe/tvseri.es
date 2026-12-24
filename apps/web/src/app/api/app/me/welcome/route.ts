import {
  type AppWelcomeStamped,
  WelcomeUpdateSchema,
} from '@tvseri.es/schemas';

import { stampWelcomeFor } from '@/lib/welcome/account';

import { appRoute } from '../../_lib/appRoute';
import { bodyOf } from '../../_lib/input';

/**
 * `PUT /api/app/me/welcome` (`{ seen: true }` when the welcome opens,
 * `{ usernameChosen: true }` when the member keeps the generated
 * username): the web's write (`stampWelcomeFor`); the server stamps the
 * time, once
 */
export const PUT = appRoute(async (viewer, req): Promise<AppWelcomeStamped> => {
  const stamped = await stampWelcomeFor(
    viewer,
    await bodyOf(req, WelcomeUpdateSchema),
  );
  return {
    dismissed: stamped.welcomeDismissedAt !== undefined,
    usernameChosen: stamped.usernameChosenAt !== undefined,
    welcomeSeen: stamped.welcomeSeenAt !== undefined,
  };
});
