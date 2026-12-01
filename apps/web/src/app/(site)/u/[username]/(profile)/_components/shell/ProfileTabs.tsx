import { getViewer } from '@/auth/viewer';
import statsPath from '@/lib/routing/statsPath';

import { getProfile, type ProfileParams } from '../../_data/profile';
import TabLinks from './TabLinks';
import TabsFrame from './TabsFrame';

/**
 * The tab bar of a profile, named from the URL: every profile has all six
 * tabs, so it waits only for the session's own check (`getViewer`, no API
 * read), not for the profile read. Signed out it never draws: the profile
 * read answers the 401 (or the 404) as it does for the page. Another
 * spelling of the username links that spelling until the page's own hole
 * moves the URL to the canonical one (`getProfile`).
 */
export default async function ProfileTabs({
  params,
}: Readonly<{ params: ProfileParams }>) {
  const [{ username }, viewer] = await Promise.all([params, getViewer()]);
  if (!viewer) {
    await getProfile(params);
  }
  const statsHref = statsPath(username, new Date().getUTCFullYear());
  return (
    <TabsFrame>
      <TabLinks statsHref={statsHref} username={username} />
    </TabsFrame>
  );
}
