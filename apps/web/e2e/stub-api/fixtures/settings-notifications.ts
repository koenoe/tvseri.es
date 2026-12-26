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
 * something ahead on every row; mira two stopped services, a long season to
 * finish and nothing dated; anyone else is new and has nothing. Choices and
 * phones live as long as the stub process.
 */

const ALEX_ID = '01STUBALEX0000000000000000';
const MIRA_ID = '01STUBMIRA0000000000000000';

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

const backdrop = (name: string) =>
  `https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/st_b_${name}.jpg`;

type Answer = Omit<NotificationSettings, 'off'>;

const NEXT: Answer['next'] = {
  episodes: {
    at: Date.parse('2026-11-13T18:00:00Z'),
    episode: 8,
    image:
      'https://image.tmdb.org/t/p/w454_and_h254_bestv2/st_s_pitt_s02e08.jpg',
    posterImage: poster('pitt'),
    season: 2,
    seriesId: 250308,
    title: 'The Pitt',
  },
  finished: {
    left: 1,
    posterImage: poster('severance'),
    seriesId: 95396,
    title: 'Severance',
    total: 10,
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

const NEW: Answer = {
  art: { finished: [], followed: [] },
  next: {
    episodes: null,
    finished: null,
    followers: null,
    seasons: null,
    syncs: { running: [], stopped: [] },
  },
};

const ANSWERS: Readonly<Record<string, Answer>> = {
  [ALEX_ID]: {
    art: {
      finished: [poster('chernobyl'), poster('dark')],
      followed: [
        { backdropImage: backdrop('slow'), posterImage: poster('slow') },
      ],
    },
    next: NEXT,
  },
  [MIRA_ID]: {
    art: {
      finished: [poster('chernobyl')],
      followed: [
        { backdropImage: backdrop('slow'), posterImage: poster('slow') },
      ],
    },
    next: {
      ...NEW.next,
      finished: {
        left: 9,
        posterImage: poster('bear'),
        seriesId: 136315,
        title: 'The Bear',
        total: 38,
      },
      followers: {
        at: Date.parse('2026-11-02T20:14:00Z'),
        level: null,
        username: 'marathonwatcher-2026',
      },
      syncs: { running: ['bbc'], stopped: ['netflix', 'prime'] },
    },
  },
};

export const routes: readonly StubRoute[] = [
  {
    handle: settingsRoute((_request, { id }) =>
      ok({
        ...(ANSWERS[id] ?? NEW),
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
