import * as v from 'valibot';

import { ask, failureOf, parseJson, readFailure } from '@/lib/connections/http';
import type { CookieJar } from '@/lib/connections/jar';
import { NO_PROFILE, type ReadFailure } from '@/lib/connections/reader';

import { BBC_PAGE_HEADERS, LABEL, renewingOnce } from './activity';

/**
 * Which BBC profile the session is on. Profiles are children's (under 13),
 * kept under the adult account, and iPlayer's history is the active one's:
 * the sync reads only the profile it was linked on. The BBC's account bar
 * asks the session service, as here.
 */

const PROFILES_URL = 'https://session.bbc.co.uk/session/profiles';

/** The account holder's own id in the BBC's profile switcher */
const ADMIN = 'admin';

const optionalText = v.fallback(v.optional(v.string()), undefined);

/** Only what the sync keeps: the account's email and username are never read */
const ProfilesSchema = v.object({
  activeProfileId: optionalText,
  profileAdmin: v.object({ displayName: optionalText }),
  profiles: v.fallback(v.array(v.unknown()), []),
});

const ChildSchema = v.object({ displayName: optionalText, id: v.string() });

export type BbcProfile = Readonly<{
  /** `NO_PROFILE` for the account holder, so links made before profiles still match */
  id: string;
  name: string | null;
}>;

const nameOf = (name: string | undefined) => name?.trim() || null;

const readOnce = async (
  jar: CookieJar,
  renewed: boolean,
): Promise<Readonly<{ ok: true; profile: BbcProfile }> | ReadFailure> => {
  const answer = await ask(
    PROFILES_URL,
    { headers: BBC_PAGE_HEADERS, redirect: 'manual' },
    { jar },
  );
  if (!answer) {
    return readFailure('unavailable');
  }
  if (answer.status >= 300 && answer.status < 400) {
    return readFailure('changed');
  }
  if (answer.status < 200 || answer.status >= 300) {
    // A refusal of a token just renewed says nothing of the session: the
    // renewal itself was the BBC's word on it
    return failureOf(answer, {
      label: LABEL,
      ...(renewed && { signedOutOn: [] }),
    });
  }
  const parsed = v.safeParse(ProfilesSchema, parseJson(answer.text));
  if (!parsed.success) {
    return readFailure('changed');
  }
  const { activeProfileId, profileAdmin, profiles } = parsed.output;
  if (activeProfileId === undefined || activeProfileId === ADMIN) {
    return {
      ok: true,
      profile: { id: NO_PROFILE, name: nameOf(profileAdmin.displayName) },
    };
  }
  const child = profiles
    .map((profile) => v.safeParse(ChildSchema, profile))
    .find(
      (profile) => profile.success && profile.output.id === activeProfileId,
    );
  return {
    ok: true,
    profile: {
      id: activeProfileId,
      name: child?.success ? nameOf(child.output.displayName) : null,
    },
  };
};

export const readActiveProfile = (
  jar: CookieJar,
): Promise<Readonly<{ ok: true; profile: BbcProfile }> | ReadFailure> =>
  renewingOnce(jar, (renewed) => readOnce(jar, renewed));
