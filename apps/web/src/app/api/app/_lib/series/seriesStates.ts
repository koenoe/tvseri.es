import 'server-only';

import { type AppSeriesStates, SeriesStatesSchema } from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';
import {
  type ControlState,
  NEW_TO_YOU,
  toControlState,
} from '@/lib/marking/controlState';
import { linkWords, ON_WATCHLIST } from '@/lib/marking/faceWords';

type AppSeriesState = AppSeriesStates['states'][number];

/** The one button's words (`MarkSingle`); null: the pair */
function faceOf(state: ControlState): AppSeriesState['face'] {
  switch (state.kind) {
    case 'new':
      return null;
    case 'watchlist':
      return { fact: null, label: ON_WATCHLIST };
    default:
      // Finished's fact is the tile's own seasons, which the app holds
      return linkWords(state, null);
  }
}

const appStateOf = (seriesId: number, state: ControlState): AppSeriesState => ({
  face: faceOf(state),
  kind: state.kind,
  next:
    state.kind === 'watching' && state.next
      ? { episode: state.next.episodeNumber, season: state.next.seasonNumber }
      : null,
  onWatchlist: state.onWatchlist,
  seriesId,
});

/**
 * The viewer's state of each asked series (`GET /me/series-states`, one
 * read), as the web's controls draw it. Unlike the web's loader, a failed
 * read throws: the app keeps what it drew, never a pair for a series the
 * viewer has. An id the API leaves out is new, as on the web.
 */
export async function answerSeriesStates(
  accessToken: string,
  ids: ReadonlyArray<number>,
): Promise<AppSeriesStates> {
  const { states } = await apiFetch('/me/series-states', {
    accessToken,
    query: { ids: ids.join(',') },
    schema: SeriesStatesSchema,
  });
  return {
    states: ids.map((id) => {
      const state = states[String(id)];
      return appStateOf(id, state ? toControlState(state) : NEW_TO_YOU);
    }),
  };
}
