import { loadSettingsCounts } from '../../_data/counts';
import { getSettingsSession, getSettingsViewer } from '../../_data/session';
import ProfileEditor from './ProfileEditor';
import previewData from './previewData';

/**
 * The streamed part of Profile: the session (the saved name, username and
 * email) and the counts the preview shows. Only the fields the client uses
 * cross to it.
 */
export default async function ProfileSection() {
  const [{ user }, counts] = await Promise.all([
    getSettingsSession(),
    getSettingsViewer().then(({ id }) => loadSettingsCounts(id)),
  ]);

  const preview = previewData(user, counts, Date.now());
  const email = user.email ?? '—';
  const initial = { name: user.name ?? '', username: user.username };

  return <ProfileEditor email={email} initial={initial} preview={preview} />;
}
