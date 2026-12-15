import {
  type AppWelcomeStamped,
  WelcomeUpdateSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { stampWelcomeFor } from '@/lib/welcome/account';

import { appError, appRoute } from '../../_lib/appRoute';

/**
 * `PUT /api/app/me/welcome` (`{ seen: true }` when the welcome opens,
 * `{ usernameChosen: true }` when the member keeps the generated
 * username): the web's write (`stampWelcomeFor`); the server stamps the
 * time, once
 */
export const PUT = appRoute(
  async (viewer, req): Promise<AppWelcomeStamped | Response> => {
    const body: unknown = await req.json().catch(() => null);
    const input = v.safeParse(WelcomeUpdateSchema, body);
    if (!input.success) {
      return appError('InvalidRequest', 400);
    }
    const stamped = await stampWelcomeFor(viewer, input.output);
    if (!stamped.ok) {
      return stamped.error === 'unauthenticated'
        ? appError('Unauthorized', 401)
        : appError('Failed', 502);
    }
    return {
      dismissed: stamped.data.welcomeDismissedAt !== undefined,
      usernameChosen: stamped.data.usernameChosenAt !== undefined,
      welcomeSeen: stamped.data.welcomeSeenAt !== undefined,
    };
  },
);
