import {
  NotificationChoiceSchema,
  type NotificationKind,
  NotificationKindSchema,
  type NotificationSettings,
  RegisterDeviceSchema,
  RemoveDeviceSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import type { StubRoute } from '../types.ts';
import { settingsRoute } from './settings/http.ts';
import { fail, ok } from './show/http.ts';

/**
 * The app's Notifications (`/me/notifications`, `/me/devices`): alex has
 * something ahead on every row, anyone else nothing. Choices and phones live
 * as long as the stub process.
 */

const ALEX_ID = '01STUBALEX0000000000000000';

const off = new Map<string, Set<NotificationKind>>();
const phones = new Map<string, string>();

/** Every choice and phone forgotten (tests) */
export const resetNotifications = (): void => {
  off.clear();
  phones.clear();
};

/** Whose phone this token is, if anyone's */
export const ownerOfPhone = (token: string): string | undefined =>
  phones.get(token);

const poster = (name: string) =>
  `https://image.tmdb.org/t/p/w300_and_h450_bestv2/st_p_${name}.jpg`;

const AHEAD: NotificationSettings['next'] = {
  episodes: {
    at: Date.parse('2026-11-13T18:00:00Z'),
    posterImage: poster('pitt'),
    seriesId: 250308,
    title: 'The Pitt',
  },
  finished: {
    left: 1,
    posterImage: poster('severance'),
    seriesId: 95396,
    title: 'Severance',
  },
  followers: {
    at: Date.parse('2026-11-09T20:14:00Z'),
    level: 'super',
    username: 'juno',
  },
  seasons: {
    at: Date.parse('2026-11-27T18:00:00Z'),
    posterImage: poster('tulsa_king'),
    season: 4,
    seriesId: 153312,
    title: 'Tulsa King',
    what: 'complete',
  },
  syncs: { running: ['netflix', 'prime', 'bbc'], stopped: [] },
};

const NOTHING: NotificationSettings['next'] = {
  episodes: null,
  finished: null,
  followers: null,
  seasons: null,
  syncs: { running: [], stopped: [] },
};

export const routes: readonly StubRoute[] = [
  {
    handle: settingsRoute((_request, { id }) =>
      ok({
        next: id === ALEX_ID ? AHEAD : NOTHING,
        off: [...(off.get(id) ?? [])],
      } satisfies NotificationSettings),
    ),
    path: '/me/notifications',
  },
  {
    handle: settingsRoute(({ body, params }, { id }) => {
      const choice = v.safeParse(NotificationChoiceSchema, body);
      const kind = v.safeParse(NotificationKindSchema, params.kind);
      if (!choice.success || !kind.success) {
        return fail(400, 'Invalid');
      }
      const kinds = new Set(off.get(id));
      if (choice.output.on) {
        kinds.delete(kind.output);
      } else {
        kinds.add(kind.output);
      }
      off.set(id, kinds);
      return ok(null, 204);
    }),
    method: 'PUT',
    path: '/me/notifications/:kind',
  },
  {
    handle: settingsRoute(({ body }, { id }) => {
      const phone = v.safeParse(RegisterDeviceSchema, body);
      if (!phone.success) {
        return fail(400, 'Invalid');
      }
      phones.set(phone.output.token, id);
      return ok(null, 204);
    }),
    method: 'PUT',
    path: '/me/devices',
  },
  {
    handle: settingsRoute(({ body }, { id }) => {
      const phone = v.safeParse(RemoveDeviceSchema, body);
      if (!phone.success) {
        return fail(400, 'Invalid');
      }
      if (phones.get(phone.output.token) === id) {
        phones.delete(phone.output.token);
      }
      return ok(null, 204);
    }),
    method: 'POST',
    path: '/me/devices/remove',
  },
];
