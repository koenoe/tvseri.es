import { privateJson } from '@/app/api/_lib/answers';
import { loadWelcomeTop } from '@/lib/welcome/suggestions';

import { ownPagesRoute } from '../../../handlers';
import { welcomeViewer } from '../_lib/welcomeViewer';

/**
 * `GET /api/me/welcome/top`: today's top series for the services step's
 * pill and ground, asked again once the member's services change (the top
 * one on their services, else Home's Spotlight pick); null without one
 */
export const GET = ownPagesRoute(async (viewer, req) => {
  const member = await welcomeViewer(viewer, req);
  if (member instanceof Response) {
    return member;
  }
  return privateJson(await loadWelcomeTop(member.providers, member.region));
});
