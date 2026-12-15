import type { AppUsernameCheck } from '@tvseri.es/schemas';
import { checkUsername } from '@/lib/account/usernameCheck';
import { usernameHint } from '@/lib/account/usernameHint';

import { appError, appRoute } from '../../_lib/appRoute';

/** As long as a profile save takes (`ProfileInputSchema`) */
const MAX_DRAFT = 128;

/**
 * `GET /api/app/me/username-check?username=&saved=`: the hint under
 * Profile's username field for whatever the member typed, the web form's
 * words (`usernameHint`) and its check (`checkUsername`, by the session's
 * id). As on the web, the form sends the saved username it holds: it only
 * words the hint, and asking `GET /me` at every pause in typing would cost a
 * read the check never needs. One rule on the server: the slug suggestion
 * needs the API's own slug rule (`toSlug`), so the app never words it.
 */
export const GET = appRoute(
  async (viewer, req): Promise<AppUsernameCheck | Response> => {
    const query = req.nextUrl.searchParams;
    const draft = query.get('username') ?? '';
    const saved = query.get('saved');
    if (saved === null || draft.length > MAX_DRAFT) {
      return appError('InvalidRequest', 400);
    }
    // The saved one is never checked, and a refused one never looked up
    const status =
      draft === saved ? null : await checkUsername(viewer.id, draft);
    return usernameHint({
      availability:
        status === null || status === 'invalid' ? 'unknown' : status,
      draft,
      oldLink: query.get('oldLink') !== '0',
      saved,
    });
  },
);
