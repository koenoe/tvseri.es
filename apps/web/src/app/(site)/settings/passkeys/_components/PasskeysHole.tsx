import { readPasskeysFor } from '@/lib/account/passkeys';

import { getSettingsViewer } from '../../_data/session';
import PasskeysCard from './PasskeysCard';

/** The list's hole: the token is enough (no `GET /me`) */
export default async function PasskeysHole() {
  const list = await readPasskeysFor(await getSettingsViewer());
  return <PasskeysCard initial={list} />;
}
