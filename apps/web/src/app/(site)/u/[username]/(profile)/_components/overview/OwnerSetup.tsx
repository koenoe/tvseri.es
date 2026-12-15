import SetupHint from '@/components/setup/SetupHint';
import SetupRow from '@/components/setup/SetupRow';
import SetupRowGhost from '@/components/setup/SetupRowGhost';
import profilePath from '@/lib/routing/profilePath';
import { setupHintOf } from '@/lib/welcome/setupHint';
import { viewerSetup } from '@/lib/welcome/viewerSetup';

import type { Profile } from '../../_data/profile';

/**
 * Finish setting up on the owner's overview, above Up next, while it is open
 * (Home's rule, `viewerSetup`): Continue comes back here after the welcome.
 * Nothing for a visitor, and no space kept once it closed. Quiet: a failed
 * read draws nothing.
 */
export default async function OwnerSetup({
  profile,
}: Readonly<{ profile: Profile }>) {
  if (profile.viewer !== 'owner') {
    return null;
  }
  const setup = await viewerSetup(
    profile.accessToken,
    profile.user.createdAt,
    profile.user.username,
  );
  const hint = setupHintOf(setup);
  return (
    <>
      {setup ? (
        <SetupRow next={profilePath(profile.user.username)} setup={setup} />
      ) : null}
      <SetupHint setup={hint} />
    </>
  );
}

/** Its place before it streams in, held while it was open here last (`data-setup`) */
export function OwnerSetupSkeleton() {
  return <SetupRowGhost className="hidden [html[data-setup]_&]:block" />;
}
