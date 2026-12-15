import type { AppWelcomeSuggestions } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { loadWelcomeSuggestions } from '@/lib/welcome/suggestions';
import { WelcomeSuggestionsQuerySchema } from '@/lib/welcome/suggestionsQuery';

import { appError, degradedIf, publicAppRoute } from '../../_lib/appRoute';

/**
 * `GET /api/app/welcome/suggestions?list=&page=&region=&services=` or
 * `?q=&region=`: one page of a welcome step's grid for a region and a set
 * of services (`loadWelcomeSuggestions`, as the web's
 * `/api/welcome/suggestions`), or a search. Public: every tile's `state`
 * is null and the viewer's come from `/api/app/welcome/states`, so the
 * CDN keeps one answer per URL for the `short` life (trending changes
 * daily); one built over a failed read only for the outage life.
 */
export const GET = publicAppRoute(
  'short',
  async (req): Promise<AppWelcomeSuggestions | Response> => {
    const query = v.safeParse(
      WelcomeSuggestionsQuerySchema,
      Object.fromEntries(req.nextUrl.searchParams),
    );
    if (!query.success) {
      return appError('InvalidRequest', 400);
    }
    const { answer, degraded } = await loadWelcomeSuggestions(query.output);
    return degradedIf(answer, degraded);
  },
);
