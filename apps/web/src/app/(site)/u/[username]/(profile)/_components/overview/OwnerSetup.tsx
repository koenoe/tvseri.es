import { cookieViewer } from '@/auth/viewerContext';
import SetupHint from '@/components/setup/SetupHint';
import SetupRow from '@/components/setup/SetupRow';
import SetupRowGhost from '@/components/setup/SetupRowGhost';
import { resolveRegion } from '@/lib/geo';
import profilePath from '@/lib/routing/profilePath';
import { setupHintOf } from '@/lib/welcome/setupHint';
import { viewerSetup } from '@/lib/welcome/viewerSetup';

import type { Profile } from '../../_data/profile';

/**
 * Finish setting up on the owner's overview, above Up next, while it is open
 * (Home's rule, `viewerSetup`): Continue comes back here after the welcome.
 * Its own hole, so its read never holds Up next back. The owner's account
 * (`GET /me`, shared with the profile read) says when it's dismissed; their
 * connections aren't read here just to skip it (Home reads them anyway).
 * Nothing for a visitor, and no space kept once it closed. Quiet: a failed
 * read draws nothing and leaves the hint as it was.
 */
export default async function OwnerSetup({
  profile,
}: Readonly<{ profile: Profile }>) {
  if (profile.viewer !== 'owner') {
    return null;
  }
  const user = await (await cookieViewer())?.user();
  if (!user) {
    return null;
  }
  const setup = await viewerSetup(profile.accessToken, {
    region: await resolveRegion(user),
    user,
  });
  // not known (the read failed): nothing drawn, the hint left as it was
  if (setup === undefined) {
    return null;
  }
  const hint = setupHintOf(setup);
  const next = profilePath(profile.user.username);
  return (
    <>
      {setup ? <SetupRow next={next} setup={setup} /> : null}
      <SetupHint setup={hint} />
    </>
  );
}

/** Its place before it streams in, held while it was open here last (`SetupRowGhost`) */
export const OwnerSetupSkeleton = SetupRowGhost;
