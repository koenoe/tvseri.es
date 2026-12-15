/**
 * The welcome's own API routes, as `apps/api` answers them:
 *
 * - `GET /me/setup` (`lib/setup.ts`): the five parts from what the viewer
 *   has in this stub: services from Settings' copy of the user, watching
 *   and watched from the show store's marks and watchlist (by the API's
 *   rules, `stateOf`), the username's stamp, an import as history; hidden
 *   once all five are done or 30 days after sign-up.
 * - `PUT /me/welcome` (`WelcomeUpdateSchema`): stamps on the user, once, so
 *   `GET /me` carries them too.
 */
import {
  SETUP_PARTS,
  type SetupStatus,
  WelcomeUpdateSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import type { StubRoute } from '../types.ts';
import { settingsOf } from './settings/store.ts';
import { fail, isResponse, ok, requireViewer } from './show/http.ts';
import { userState } from './show/store.ts';
import { stateOf } from './show/viewerState.ts';

const DAY = 86_400_000;
const ESTABLISHED_ACCOUNT_MS = 30 * DAY;
const GENERATED_USERNAME = /^[a-z]+-[a-z]+-[1-9]\d{0,2}$/;

const setupOf = (userId: string): SetupStatus | null => {
  const settings = settingsOf(userId);
  if (!settings) {
    return null;
  }
  const { user } = settings;
  const marks = userState(userId);
  const states = marks
    ? [...new Set([...marks.watched.keys(), ...marks.watchlist.keys()])].map(
        (id) => stateOf(marks, id).state,
      )
    : [];
  const established =
    Date.now() - Date.parse(user.createdAt) > ESTABLISHED_ACCOUNT_MS;
  const history =
    Boolean(settings.plex) ||
    Boolean(settings.lastImport && !settings.lastImport.undoneAt);
  const parts = {
    history,
    services: (user.watchProviders?.length ?? 0) > 0,
    username:
      user.usernameChosenAt !== undefined ||
      (established &&
        user.welcomeSeenAt === undefined &&
        !GENERATED_USERNAME.test(user.username)),
    watched: states.some(
      (state) => state === 'finished' || state === 'up-to-date',
    ),
    watching: states.some(
      (state) =>
        state === 'watching' || state === 'watchlist' || state === 'up-to-date',
    ),
  };
  const doneCount = SETUP_PARTS.filter((part) => parts[part]).length;
  return {
    doneCount,
    hidden:
      user.welcomeDismissedAt !== undefined ||
      doneCount === SETUP_PARTS.length ||
      (history && user.welcomeSeenAt === undefined),
    parts,
    welcomeSeen: user.welcomeSeenAt !== undefined,
  };
};

export const routes: readonly StubRoute[] = [
  {
    handle: ({ headers }) => {
      const viewer = requireViewer(headers);
      if (isResponse(viewer)) {
        return viewer;
      }
      const setup = setupOf(viewer.id);
      return setup ? ok(setup) : fail(404, 'User not found');
    },
    path: '/me/setup',
  },
  {
    handle: ({ body, headers }) => {
      const viewer = requireViewer(headers);
      if (isResponse(viewer)) {
        return viewer;
      }
      const input = v.safeParse(WelcomeUpdateSchema, body);
      if (!input.success) {
        return fail(400, 'Invalid body');
      }
      const settings = settingsOf(viewer.id);
      if (!settings) {
        return fail(404, 'User not found');
      }
      const now = Date.now();
      const stamps: {
        usernameChosenAt?: number;
        welcomeDismissedAt?: number;
        welcomeSeenAt?: number;
      } = {};
      if (input.output.seen) {
        stamps.welcomeSeenAt = settings.user.welcomeSeenAt ?? now;
      }
      if (input.output.usernameChosen) {
        stamps.usernameChosenAt = settings.user.usernameChosenAt ?? now;
      }
      if (input.output.dismissed) {
        stamps.welcomeDismissedAt = settings.user.welcomeDismissedAt ?? now;
      }
      settings.user = { ...settings.user, ...stamps };
      return ok(stamps);
    },
    method: 'PUT',
    path: '/me/welcome',
  },
];
