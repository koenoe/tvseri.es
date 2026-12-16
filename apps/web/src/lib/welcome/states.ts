import 'server-only';

import {
  type AppWelcomeStates,
  idListSchema,
  SERIES_STATES_MAX_IDS,
  SeriesStatesSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { apiFetch } from '@/lib/api/client';
import { toControlState } from '@/lib/marking/controlState';

import { welcomeStateOf } from './state';

/** `?ids=`: the series whose states the welcome asks for, on the web and in the app */
export const WelcomeStatesQuerySchema = v.object({
  ids: idListSchema(SERIES_STATES_MAX_IDS),
});

/**
 * The viewer's layer over the public suggestions: each asked series' state,
 * worded, in the asked order. A failed read leaves them unpicked, so the
 * grid still draws.
 */
export async function readWelcomeStates(
  accessToken: string,
  ids: ReadonlyArray<number>,
): Promise<AppWelcomeStates> {
  const bounded = ids.slice(0, SERIES_STATES_MAX_IDS);
  const unpicked = (): AppWelcomeStates => ({
    states: bounded.map((seriesId) => ({ seriesId, state: null })),
  });
  if (bounded.length === 0) {
    return unpicked();
  }
  try {
    const { states } = await apiFetch('/me/series-states', {
      accessToken,
      query: { ids: bounded.join(',') },
      schema: SeriesStatesSchema,
    });
    return {
      states: bounded.map((seriesId) => {
        const state = states[String(seriesId)];
        return {
          seriesId,
          state: state
            ? welcomeStateOf(
                toControlState(state),
                state.state === 'watching' && state.stopped === true,
              )
            : null,
        };
      }),
    };
  } catch {
    return unpicked();
  }
}
