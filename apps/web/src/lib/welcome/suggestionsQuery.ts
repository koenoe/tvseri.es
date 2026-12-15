import { WelcomeListSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';

/** As far as Show more can page (12 a page) */
const MAX_PAGE = 20;

/**
 * Shared query schema for `GET /api/me/welcome/suggestions` and
 * `GET /api/app/welcome/suggestions`: either a paged list or a search query.
 */
export const WelcomeSuggestionsQuerySchema = v.union([
  v.strictObject({
    list: WelcomeListSchema,
    page: v.optional(
      v.pipe(
        v.string(),
        v.toNumber(),
        v.integer(),
        v.minValue(1),
        v.maxValue(MAX_PAGE),
      ),
      '1',
    ),
  }),
  v.strictObject({
    q: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(100)),
    /** When `watching`, skips per-result season enrichment (only Watched uses `seasons`). */
    step: v.optional(v.picklist(['watched', 'watching'])),
  }),
]);
