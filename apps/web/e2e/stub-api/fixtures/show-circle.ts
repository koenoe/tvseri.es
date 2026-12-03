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
 * has four: juno likes it, tamsin is watching it, oskar finished it, bea
 * wants to watch it (the line names juno and tamsin on desktop, "+2 in your
 * circle"; juno alone on a phone, "+3"). Nobody follows the show rig's other
 * viewers, so theirs is empty, but nina's, which has no snapshot yet:
 * unavailable (the reserved box stays blank). On Harbour Lights (900004), which alex
 * hasn't started, juno likes it and oskar stopped after S1 (the stop a
 * friend tells you before you start): both named on desktop, no opener
 * there; "+1 in your circle" on a phone. The heavy profile
 * (`marathonwatcher-2026`) has the 20 most a circle holds on The Bear, each
 * with a 33-character username, every state among them: the long-name case
 * ("stopped after S1" never truncates).
 */
import type {
  CircleIds,
  SeriesCircle,
  SeriesCirclePerson,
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
    juno: 'favourite',
    oskar: 'finished',
    tamsin: 'watching',
  },
  // Harbour Lights: alex hasn't started it, so the Seen-before card holds it
  900004: { juno: 'favourite', oskar: 'stopped' },
};

/** Every stop here is at season 1's last episode: "stopped after S1" */
const STOPPED_AT: SeriesCirclePerson['stopped'] = { after: true, season: 1 };

/** As the API: the 20 closest matches */
const CIRCLE_PEOPLE = 20;

/** The heavy profile's circle on The Bear: every state, round and round */
const HEAVY = 'marathonwatcher-2026';
const HEAVY_STATES: ReadonlyArray<SeriesCircleState> = [
  'favourite',
  'stopped',
  'watching',
  'finished',
  'wants',
];

const stateOf = (
  viewer: PersonName,
  seriesId: number,
  username: string,
  index: number,
): SeriesCircleState | undefined =>
  viewer === HEAVY
    ? seriesId === 136315
      ? HEAVY_STATES[index % HEAVY_STATES.length]
      : undefined
    : STATES[seriesId]?.[username as PersonName];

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
      // nina's circle has no snapshot yet (the API's answer then)
      if (viewer === 'nina') {
        return ok({ unavailable: true } satisfies SeriesCircle);
      }
      const seriesId = Number(request.params.id);
      const people = followed(viewer).flatMap((row, index) => {
        const state = stateOf(viewer, seriesId, row.username, index);
        return state
          ? [
              {
                id: row.id,
                level: row.match.level,
                sharedCount: row.match.sharedCount,
                state,
                ...(state === 'stopped' && { stopped: STOPPED_AT }),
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
      const people = followed(viewer);
      const ids = [
        ...new Set([136315, ...Object.keys(STATES).map(Number)]),
      ].filter((id) =>
        people.some((row, index) => stateOf(viewer, id, row.username, index)),
      );
      return ok({ ids } satisfies CircleIds);
    },
    path: '/me/circle-ids',
  },
];
