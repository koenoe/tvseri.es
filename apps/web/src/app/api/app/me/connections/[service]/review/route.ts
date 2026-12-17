import {
  type AppConnectionReviewPage,
  ConnectionServiceSchema,
  ReviewCursorSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { unresolvedPage } from '@/lib/connections/review/loadUnresolved';

import { appError, appRoute } from '../../../../_lib/appRoute';
import { reviewGroupsAnswer } from '../../../../_lib/settings/connectionReview';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `GET /api/app/me/connections/:service/review?cursor=`: Show more, the
 * review list's page after `cursor` (the detail's `review.nextCursor`);
 * without one, the first page again. Worded as the detail's first page.
 */
export const GET = appRoute(
  async (
    viewer,
    req,
    { params }: Context,
  ): Promise<AppConnectionReviewPage | Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const cursor = v.safeParse(
      ReviewCursorSchema,
      req.nextUrl.searchParams.get('cursor'),
    );
    if (!cursor.success) {
      return appError('InvalidRequest', 400);
    }
    const { items, nextCursor } = await unresolvedPage(
      viewer,
      service,
      cursor.output,
    );
    return {
      groups: reviewGroupsAnswer(items),
      nextCursor,
      order: items.map(({ key }) => key),
    };
  },
);
