import type { AppUsernameCheck } from '@tvseri.es/schemas';
import { checkUsername } from '@/lib/account/usernameCheck';
import { usernameHint } from '@/lib/account/usernameHint';
import { ApiError } from '@/lib/api/client';

import { appError, appRoute } from '../../_lib/appRoute';

/** As long as a profile save takes (`ProfileInputSchema`) */
const MAX_DRAFT = 128;

/**
 * `GET /api/app/me/username-check?username=`: the hint under Profile's
 * username field for whatever the member typed, the web form's words
 * (`usernameHint`) and its check (`checkUsername`). One rule on the server:
 * the slug suggestion needs the API's own slug rule (`toSlug`), so the app
 * never words it.
 */
export const GET = appRoute(
  async (viewer, req): Promise<AppUsernameCheck | Response> => {
    const draft = req.nextUrl.searchParams.get('username') ?? '';
    if (draft.length > MAX_DRAFT) {
      return appError('InvalidRequest', 400);
    }
    const user = await viewer.user();
    if (!user) {
      throw new ApiError(404, 'UserNotFound');
    }
    // The saved one is never checked, and a refused one never looked up
    const status =
      draft === user.username ? null : await checkUsername(viewer.id, draft);
    return usernameHint({
      availability:
        status === null || status === 'invalid' ? 'unknown' : status,
      draft,
      saved: user.username,
    });
  },
);
