import type { AppWelcomeHistory } from '@tvseri.es/schemas';

import { appRoute } from '../../_lib/appRoute';
import { loadConnectedApps } from '../../_lib/settings/connectedCards';
import {
  welcomeHistoryAnswer,
  welcomeOrder,
} from '../../_lib/settings/welcomeHistoryAnswer';

/**
 * `GET /api/app/welcome/history`: the welcome's connect step, its own read
 * apart from the welcome's: read when the step shows, so the services are
 * the ones the first step saved, and again after each connect.
 */
export const GET = appRoute(
  async (viewer): Promise<AppWelcomeHistory> =>
    welcomeHistoryAnswer(await loadConnectedApps(viewer, welcomeOrder)),
);
