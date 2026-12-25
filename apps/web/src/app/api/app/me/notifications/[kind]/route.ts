import {
  type AppNotificationsSaved,
  NotificationChoiceSchema,
  NotificationKindSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { setNotificationFor } from '@/lib/account/notifications';

import { AppNotFound, appRoute } from '../../../_lib/appRoute';
import { bodyOf } from '../../../_lib/input';

type Context = Readonly<{ params: Promise<{ kind: string }> }>;

/** `PUT /api/app/me/notifications/[kind]` (`{ on }`) */
export const PUT = appRoute(
  async (viewer, req, { params }: Context): Promise<AppNotificationsSaved> => {
    const { kind } = await params;
    if (!v.is(NotificationKindSchema, kind)) {
      throw new AppNotFound();
    }
    const { on } = await bodyOf(req, NotificationChoiceSchema);
    await setNotificationFor(viewer, kind, on);
    return { saved: true };
  },
);
