import 'server-only';

import type { AppSetup, User } from '@tvseri.es/schemas';
import { setupStatusOf } from '@tvseri.es/utils';

import { ApiError } from '@/lib/api/client';

import { readSetup } from './account';
import { resolveSetupAnswer } from './setupPreview';

/**
 * What the page already read about the member before `GET /me/setup`: the
 * profile (`GET /me`) and, where the page reads them anyway (Home), their
 * connected services (`GET /me/connections`). null or left out: not known.
 */
export type SetupFacts = Readonly<{
  user: Pick<
    User,
    'createdAt' | 'username' | 'watchProviders' | 'welcomeDismissedAt'
  >;
  connections?: ReadonlyArray<unknown> | null;
}>;

/**
 * Finish setting up is known to be closed for good without asking the API,
 * by the API's own rule (`setupStatusOf`): dismissed (Skip & finish), or a
 * streaming service connected (any stored connection, signed out or not, as
 * the API's `hasLinkedService` counts it). One way only: an open answer is
 * always the API's, and Plex, which isn't in the connections list, still asks.
 */
export const setupKnownClosed = ({ connections, user }: SetupFacts): boolean =>
  setupStatusOf(user, {
    connected: (connections?.length ?? 0) > 0,
    watched: false,
    watching: false,
  }).hidden;

/**
 * Finish setting up for the signed-in viewer, worded (`setupAnswer`): the
 * web's card on Home and the profile, and Home's empty states. Open for every
 * member without connected apps until done or dismissed (the API decides
 * `hidden`); no read at all once the page knows it's closed
 * (`setupKnownClosed`). Three answers: the card, null when it's closed, and
 * undefined when the read failed or timed out. Not known is not closed: the
 * card's slot then draws nothing and writes no hint, and nothing that only
 * shows once setup is closed (Home's passkey offer) takes its place.
 */
export async function viewerSetup(
  accessToken: string,
  /** `region`: where the member's services are listed (`resolveRegion`), for the art's services */
  facts: SetupFacts & Readonly<{ region: string }>,
): Promise<AppSetup | null | undefined> {
  if (setupKnownClosed(facts)) {
    return null;
  }
  try {
    const status = await readSetup(accessToken);
    return await resolveSetupAnswer(status, {
      handle: facts.user.username,
      picked: facts.user.watchProviders ?? [],
      region: facts.region,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return undefined;
    }
    throw error;
  }
}
