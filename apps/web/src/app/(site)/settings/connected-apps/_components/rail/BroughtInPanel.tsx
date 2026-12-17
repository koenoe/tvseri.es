import 'server-only';

import { broughtInDays } from '@/lib/connections/broughtInDays';
import { loadBroughtInFeed } from '@/lib/connections/broughtInFeed';
import { loadHistoryTimeZone } from '@/lib/profile/history';

import { getSettingsViewer } from '../../../_data/session';
import BroughtInList from './BroughtInList';

/**
 * Brought in's first page (40 rows), read as History's owner
 * (`?from=services`), by day in History's zone (the member's own), so the
 * days and times are right in the first paint
 */
export default async function BroughtInPanel() {
  const { accessToken, id } = await getSettingsViewer();
  const [feed, timeZone] = await Promise.all([
    loadBroughtInFeed({ accessToken, cursor: null, userId: id }),
    loadHistoryTimeZone(id),
  ]);
  const days = broughtInDays(feed.items, Date.now(), timeZone);
  return (
    <BroughtInList
      days={days}
      empty={feed.empty}
      services={feed.services}
      title={feed.title}
    />
  );
}
