import type { NextRequest } from 'next/server';
import * as v from 'valibot';

import { loadWelcomeSuggestions } from '@/lib/welcome/suggestions';
import { WelcomeSuggestionsQuerySchema } from '@/lib/welcome/suggestionsQuery';

import { publicJson } from '../../cacheHeaders';

/**
 * `GET /api/welcome/suggestions?list=&page=&region=&services=` or
 * `?q=&region=`: the welcome grid's public page (`loadWelcomeSuggestions`,
 * as the app's `/api/app/welcome/suggestions`). Never reads the session:
 * the same for everyone in a region with a set of services, so the CDN
 * keeps it for the `short` life (trending changes daily), and one built
 * over a failed read only for the outage life. The viewer's states come
 * from `/api/me/welcome/states`. Search needs no rate limit of its own:
 * each answer is the CDN's by its words, as `/api/search`'s is.
 */
export async function GET(req: NextRequest) {
  const query = v.safeParse(
    WelcomeSuggestionsQuerySchema,
    Object.fromEntries(req.nextUrl.searchParams),
  );
  if (!query.success) {
    return publicJson({ error: 'InvalidRequest' }, { status: 400 });
  }
  try {
    const { answer, degraded } = await loadWelcomeSuggestions(query.output);
    return publicJson(answer, { life: degraded ? 'unavailable' : 'short' });
  } catch {
    // apiFetch already logged the path and status
    return publicJson({ error: 'Failed' }, { life: 'no-store', status: 502 });
  }
}
