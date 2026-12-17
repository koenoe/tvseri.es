import {
  type AppConnectionResolved,
  AppConnectionResolveInputSchema,
  ConnectionServiceSchema,
  type ReviewPick,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { resolveFor } from '@/lib/connections/review/reviewWrites';
import { fixToast } from '@/lib/connections/review/words';
import { connectedService } from '@/lib/connections/services';
import { loadSeriesForWrite } from '@/lib/series/forWrite';
import { showLabelOf } from '@/lib/series/showLabelOf';

import { appError, appRoute } from '../../../../../_lib/appRoute';
import { reviewGroupsAnswer } from '../../../../../_lib/settings/connectionReview';
import { partWayFailure } from '../../../../../_lib/settings/partWayFailure';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/** A search's pick, named as the web's search result names it: "Top Boy (2019)" */
const pickedName = async ({ seriesId }: ReviewPick): Promise<string> =>
  showLabelOf(await loadSeriesForWrite(seriesId).catch(() => null));

/**
 * `POST /api/app/me/connections/:service/review/resolve`: a pick for one
 * review item's entries, the web's `resolveEntries` on the same core
 * (`resolveFor`): what matches is written and closed; what doesn't comes
 * back in `open`, asked again. A write that stopped part-way answers what
 * it closed and the failure, worded.
 */
export const POST = appRoute(
  async (
    viewer,
    req,
    { params }: Context,
  ): Promise<AppConnectionResolved | Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const input = v.safeParse(
      AppConnectionResolveInputSchema,
      await req.json().catch(() => null),
    );
    if (!input.success) {
      return appError('InvalidRequest', 400);
    }
    const { entries, label, pick } = input.output;
    const { closed, failed, open, written } = await resolveFor(
      viewer,
      service,
      { entries, pick },
    );
    const failure = partWayFailure(connectedService(service).name, failed);
    return {
      closed: [...closed],
      failed: failure,
      open: reviewGroupsAnswer(open),
      toast:
        failure === null
          ? fixToast(written, closed.length, label ?? (await pickedName(pick)))
          : null,
    };
  },
);
