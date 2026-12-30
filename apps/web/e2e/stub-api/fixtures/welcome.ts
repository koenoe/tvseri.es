/**
 * The welcome's own API routes, as `apps/api` answers them:
 *
 * - `GET /me/setup` (`lib/setup.ts`): the API's own rule (`setupStatusOf`)
 *   on what the viewer has in this stub: services and the username from
 *   Settings' copy of the user, watching and watched from the show store's
 *   marks and watchlist (by the API's rules, `stateOf`), Plex as the
 *   connection (the stub links no streaming service).
 * - `PUT /me/welcome` (`WelcomeUpdateSchema`): stamps on the user, once, so
 *   `GET /me` carries them too; answers every stamp stored.
 */
import { type SetupStatus, WelcomeUpdateSchema } from '@tvseri.es/schemas';
import { setupStatusOf } from '@tvseri.es/utils';
import * as v from 'valibot';

import type { StubRoute } from '../types.ts';
import { settingsOf } from './settings/store.ts';
import { fail, isResponse, ok, requireViewer } from './show/http.ts';
import { userState } from './show/store.ts';
import { stateOf } from './show/viewerState.ts';

const setupOf = (userId: string): SetupStatus | null => {
  const settings = settingsOf(userId);
  if (!settings) {
    return null;
  }
  const { user } = settings;
  const marks = userState(userId);
  const states = marks
    ? [...new Set([...marks.watched.keys(), ...marks.watchlist.keys()])].map(
        (id) => stateOf(marks, id),
      )
    : [];
  return setupStatusOf(user, {
    connected: Boolean(settings.plex),
    // every state but `new` is the shelf of the same name, a stop In
    // progress the Stopped shelf (the Library's Watching leaves it out)
    shelves: states.flatMap((state) =>
      state.state === 'new'
        ? []
        : state.state === 'watching' && state.stopped
          ? ['stopped' as const]
          : [state.state],
    ),
  });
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
        firstSyncClosedAt?: number;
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
      if (input.output.firstSyncClosed) {
        stamps.firstSyncClosedAt = now;
      }
      if (input.output.dismissed) {
        stamps.welcomeDismissedAt = settings.user.welcomeDismissedAt ?? now;
      }
      settings.user = { ...settings.user, ...stamps };
      // Undo (`dismissed: false`) takes the dismissal away, as the API does
      if (input.output.dismissed === false) {
        const { welcomeDismissedAt: _undone, ...kept } = settings.user;
        settings.user = kept;
      }
      const { usernameChosenAt, welcomeDismissedAt, welcomeSeenAt } =
        settings.user;
      return ok({ usernameChosenAt, welcomeDismissedAt, welcomeSeenAt });
    },
    method: 'PUT',
    path: '/me/welcome',
  },
];
