import type { AppWelcomeSuggestions } from '@tvseri.es/schemas';

import { loadWelcomeSuggestions } from '@/lib/welcome/suggestions';
import { WelcomeSuggestionsQuerySchema } from '@/lib/welcome/suggestionsQuery';

import { degradedIf, publicAppRoute } from '../../_lib/appRoute';
import { valid } from '../../_lib/input';

/**
 * `GET /api/app/welcome/suggestions?list=&page=&region=&services=` or
 * `?q=`: one page of a welcome step's grid for a region and a set
 * of services (`loadWelcomeSuggestions`, as the web's
 * `/api/welcome/suggestions`), or a search. Public: every tile's `state`
 * is null and the viewer's come from `/api/app/welcome/states`, so the
 * CDN keeps one answer per URL for the `short` life (trending changes
 * daily); one built over a failed read only for the outage life.
 */
export const GET = publicAppRoute(
  'short',
  async (req): Promise<AppWelcomeSuggestions> => {
    const { answer, degraded } = await loadWelcomeSuggestions(
      valid(
        WelcomeSuggestionsQuerySchema,
        Object.fromEntries(req.nextUrl.searchParams),
      ),
    );
    return degradedIf(answer, degraded);
  },
);
