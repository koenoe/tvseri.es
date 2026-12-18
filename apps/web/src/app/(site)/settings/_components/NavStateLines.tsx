import { plural, regionName } from '@tvseri.es/utils';
import { FailedLine } from '@/components/connections/LineSkeleton';
import LocalMoment from '@/components/connections/LocalMoment';
import PassesHint from '@/components/connections/pass/PassesHint';
import {
  connectedAppIds,
  connectedAppsMoment,
  connectedAppsSummary,
  connectedAppsText,
} from '@/lib/connections/connectedAppsLine';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { loadConnectionStatuses } from '@/lib/connections/loadStatuses';
import { importedEpisodes, importStands } from '@/lib/import/lastImport';
import { PASSKEYS_NAV_LINE } from '@/lib/passkeys/passkeyCopy';
import { getSettingsSessionOrNull, getSettingsViewer } from '../_data/session';
import type { SettingsSectionId } from '../_lib/sections';
import { servicesLine } from '../_lib/servicesLine';

const DAY = 24 * 60 * 60 * 1000;

async function ProfileLine() {
  const session = await getSettingsSessionOrNull();
  if (!session) {
    return <FailedLine />;
  }
  const { user } = session;
  return user.name ? `@${user.username} · ${user.name}` : `@${user.username}`;
}

async function ServicesLine() {
  const session = await getSettingsSessionOrNull();
  if (!session) {
    return <FailedLine />;
  }
  const { user } = session;
  return servicesLine(
    user.country ? regionName(user.country) : null,
    user.watchProviders ?? [],
  );
}

async function ImportLine() {
  const session = await getSettingsSessionOrNull();
  if (!session) {
    return <FailedLine />;
  }
  const last = session.user.lastImport;
  // "Imported 1,834 episodes today" for a fresh import that wasn't undone;
  // the server can't know the viewer's day, so "today" means the last 24h.
  if (importStands(last) && Date.now() - last.createdAt < DAY) {
    return `Imported ${plural(importedEpisodes(last), 'episode')} today`;
  }
  // An older import that stands: the viewer's own day, so the browser fills it
  if (importStands(last)) {
    return (
      <LocalMoment at={last.createdAt} prefix="Last import " style="day" />
    );
  }
  return 'Upload your CSV file';
}

/** Read here first, so Connected apps' placeholder has the right stack (`PassesHint`) */
async function ConnectedAppsLine() {
  const { accessToken } = await getSettingsViewer();
  const [plex, services] = await Promise.all([
    loadPlexStatus(accessToken),
    loadConnectionStatuses(accessToken),
  ]);
  const summary = connectedAppsSummary(plex, services);
  const moment = connectedAppsMoment(summary, plex);
  const ids = connectedAppIds(plex, services);
  return (
    <>
      {ids ? <PassesHint ids={ids} /> : null}
      {moment ? (
        <LocalMoment at={moment.at} prefix={moment.prefix} />
      ) : (
        connectedAppsText(summary)
      )}
    </>
  );
}

export default function NavStateLine({
  id,
}: Readonly<{ id: SettingsSectionId }>) {
  switch (id) {
    case 'profile':
      return <ProfileLine />;
    case 'passkeys':
      return PASSKEYS_NAV_LINE;
    case 'services':
      return <ServicesLine />;
    case 'import':
      return <ImportLine />;
    case 'connected-apps':
      return <ConnectedAppsLine />;
    case 'data':
      return 'Export or delete';
  }
}
