/**
 * Your circle on the show page, as the API answers it:
 * `GET /me/series/:id/circle` (the people the viewer follows who have the
 * show, closest taste match first, at most 20, each with their strongest
 * state) and `GET /me/circle-ids` (every show they have, the pre-paint
 * hint's ids).
 *
 * The people, their order, levels and shared counts are the viewer's Circle
 * (`circlePeople`, so a follow or unfollow in the test counts); what each
 * does with a show is the table below. On The Bear (136315) alex's circle
 * has four: juno loves it, tamsin is watching it, oskar finished it, bea
 * wants to watch it (the line names juno and tamsin on desktop, "+2 in your
 * circle"; juno alone on a phone, "+3"). Nobody follows the show rig's other
 * viewers, so theirs is empty. On Harbour Lights (900004), which alex
 * hasn't started, juno loves it and oskar finished it: both named on
 * desktop, no opener there; "+1 in your circle" on a phone.
 */
import type {
  CircleIds,
  SeriesCircle,
  SeriesCircleState,
} from '@tvseri.es/schemas';

import type { StubRequest, StubRoute } from '../types.ts';
import { ok, viewerIdOf } from './user-profile/http.ts';
import { circlePeople } from './user-profile/pages-circle.ts';
import { type PersonName, personById } from './user-profile/people.ts';

const STATES: Readonly<
  Record<number, Readonly<Partial<Record<PersonName, SeriesCircleState>>>>
> = {
  136315: {
    bea: 'wants',
    juno: 'loves',
    oskar: 'finished',
    tamsin: 'watching',
  },
  // Harbour Lights: alex hasn't started it, so the Seen-before card holds it
  900004: { juno: 'loves', oskar: 'finished' },
};

/** As the API: the 20 closest matches */
const CIRCLE_PEOPLE = 20;

const viewerOf = (request: StubRequest): PersonName | null => {
  const id = viewerIdOf(request.headers);
  const person = id ? personById(id) : undefined;
  return person ? (person.user.username as PersonName) : null;
};

const followed = (viewer: PersonName) =>
  circlePeople(viewer).following.slice(0, CIRCLE_PEOPLE);

export const routes: readonly StubRoute[] = [
  {
    handle: (request) => {
      if (!request.headers.authorization) {
        return { status: 401 };
      }
      const viewer = viewerOf(request);
      if (!viewer) {
        return ok({ people: [] } satisfies SeriesCircle);
      }
      const states = STATES[Number(request.params.id)] ?? {};
      const people = followed(viewer).flatMap((row) => {
        const state = states[row.username as PersonName];
        return state
          ? [
              {
                id: row.id,
                level: row.match.level,
                sharedCount: row.match.sharedCount,
                state,
                username: row.username,
              },
            ]
          : [];
      });
      return ok({ people } satisfies SeriesCircle);
    },
    path: '/me/series/:id/circle',
  },
  {
    handle: (request) => {
      if (!request.headers.authorization) {
        return { status: 401 };
      }
      const viewer = viewerOf(request);
      if (!viewer) {
        return ok({ ids: [] } satisfies CircleIds);
      }
      const names = new Set(followed(viewer).map((row) => row.username));
      const ids = Object.entries(STATES)
        .filter(([, states]) =>
          Object.keys(states).some((name) => names.has(name)),
        )
        .map(([id]) => Number(id));
      return ok({ ids } satisfies CircleIds);
    },
    path: '/me/circle-ids',
  },
];
