import {
  type AppConnectionResolved,
  AppConnectionResolveInputSchema,
  type ReviewPick,
} from '@tvseri.es/schemas';

import { resolveFor } from '@/lib/connections/review/reviewWrites';
import { fixToast } from '@/lib/connections/review/words';
import { connectedService } from '@/lib/connections/services';
import { loadSeriesForWrite } from '@/lib/series/forWrite';
import { showLabelOf } from '@/lib/series/showLabelOf';

import { appRoute } from '../../../../../_lib/appRoute';
import {
  bodyOf,
  type ServiceContext,
  serviceOf,
} from '../../../../../_lib/input';
import { reviewGroupsAnswer } from '../../../../../_lib/settings/connectionReview';
import { partWayFailure } from '../../../../../_lib/settings/partWayFailure';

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
    context: ServiceContext,
  ): Promise<AppConnectionResolved> => {
    const service = await serviceOf(context);
    const { entries, label, pick } = await bodyOf(
      req,
      AppConnectionResolveInputSchema,
    );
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
