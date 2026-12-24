import {
  type AppConnectionReviewPage,
  ReviewCursorSchema,
} from '@tvseri.es/schemas';

import { unresolvedPage } from '@/lib/connections/review/loadUnresolved';

import { appRoute } from '../../../../_lib/appRoute';
import { type ServiceContext, serviceOf, valid } from '../../../../_lib/input';
import { reviewGroupsAnswer } from '../../../../_lib/settings/connectionReview';

/**
 * `GET /api/app/me/connections/:service/review?cursor=`: Show more, the
 * review list's page after `cursor` (the detail's `review.nextCursor`);
 * without one, the first page again. Worded as the detail's first page.
 */
export const GET = appRoute(
  async (
    viewer,
    req,
    context: ServiceContext,
  ): Promise<AppConnectionReviewPage> => {
    const service = await serviceOf(context);
    const cursor = valid(
      ReviewCursorSchema,
      req.nextUrl.searchParams.get('cursor'),
    );
    const { items, nextCursor } = await unresolvedPage(viewer, service, cursor);
    return {
      groups: reviewGroupsAnswer(items),
      nextCursor,
      order: items.map(({ key }) => key),
    };
  },
);
