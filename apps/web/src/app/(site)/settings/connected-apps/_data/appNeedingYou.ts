import 'server-only';

import { loadConnectionStatuses } from '@/lib/connections/loadStatuses';
import type { AppBrand } from '@/lib/connections/services';
import { getSettingsViewer } from '../../_data/session';
import { appAsked, appNeedingYou } from '../_lib/appNeedingYou';

/**
 * The card to open, from the statuses the cards read anyway (one request
 * each, shared). Never rejects: a failed read opens nothing.
 */
async function loadAppNeedingYou(): Promise<AppBrand | ''> {
  try {
    const { accessToken } = await getSettingsViewer();
    return appNeedingYou(await loadConnectionStatuses(accessToken));
  } catch {
    return '';
  }
}

type SearchParams = Promise<
  Readonly<Record<string, string | string[] | undefined>>
>;

/**
 * The card that opens on arrival: the one a link asked for (`?app=`, it
 * flashes as the one that needs the viewer does), else `loadAppNeedingYou`.
 * Never rejects; read inside each card's boundary, so the page shell never
 * waits on the query.
 */
export async function loadOpenApp(
  searchParams: SearchParams,
): Promise<AppBrand | ''> {
  const asked = appAsked((await searchParams).app);
  return asked ?? loadAppNeedingYou();
}
