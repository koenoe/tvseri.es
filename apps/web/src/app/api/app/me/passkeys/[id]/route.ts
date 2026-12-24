import {
  type AppPasskeys,
  AppRenamePasskeyInputSchema,
} from '@tvseri.es/schemas';

import { removePasskeyFor, renamePasskeyFor } from '@/lib/account/passkeys';

import { appRoute } from '../../../_lib/appRoute';
import { bodyOf } from '../../../_lib/input';
import {
  passkeyRefusal,
  passkeysAnswer,
} from '../../../_lib/settings/passkeysAnswer';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/** `PATCH /api/app/me/passkeys/[id]` (`{ name }`): answers the list */
export const PATCH = appRoute(
  async (viewer, req, { params }: Context): Promise<AppPasskeys | Response> => {
    const { name } = await bodyOf(req, AppRenamePasskeyInputSchema);
    const renamed = await renamePasskeyFor(viewer, (await params).id, name);
    return renamed.ok
      ? passkeysAnswer(renamed.data)
      : passkeyRefusal(renamed.error);
  },
);

/** `DELETE /api/app/me/passkeys/[id]`: answers the list */
export const DELETE = appRoute(
  async (
    viewer,
    _req,
    { params }: Context,
  ): Promise<AppPasskeys | Response> => {
    const removed = await removePasskeyFor(viewer, (await params).id);
    return removed.ok
      ? passkeysAnswer(removed.data)
      : passkeyRefusal(removed.error);
  },
);
