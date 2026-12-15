import * as v from 'valibot';

import { privateJson } from '@/app/api/_lib/answers';
import { readWelcomeStates } from '@/lib/welcome/states';
import { loadWelcomeSuggestions } from '@/lib/welcome/suggestions';
import { WelcomeSuggestionsQuerySchema } from '@/lib/welcome/suggestionsQuery';

import { ownPagesRoute } from '../../../handlers';
import { welcomeViewer } from '../_lib/welcomeViewer';

/**
 * `GET /api/me/welcome/suggestions?list=&page=` or `?q=`: the public grid
 * (`loadWelcomeSuggestions`) for the member's region and services, with
 * their state on each tile
 */
export const GET = ownPagesRoute(async (viewer, req) => {
  const member = await welcomeViewer(viewer, req);
  if (member instanceof Response) {
    return member;
  }
  const query = v.safeParse(WelcomeSuggestionsQuerySchema, {
    ...Object.fromEntries(req.nextUrl.searchParams),
    region: member.region,
    ...(member.providers.length > 0 && !req.nextUrl.searchParams.has('q')
      ? { services: member.providers.map((p) => p.id).join(',') }
      : {}),
  });
  if (!query.success) {
    return privateJson({ error: 'InvalidRequest' }, 400);
  }
  const { answer } = await loadWelcomeSuggestions(query.output);
  const { states } = await readWelcomeStates(
    member.accessToken,
    answer.items.map((tile) => tile.seriesId),
  );
  return privateJson({
    ...answer,
    items: answer.items.map((tile, index) => ({
      ...tile,
      state: states[index]?.state ?? null,
    })),
  });
});
