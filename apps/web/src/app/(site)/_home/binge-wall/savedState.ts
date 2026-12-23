import type { BingePick } from '@tvseri.es/schemas';

import {
  type ControlState,
  isOnWatchlist,
  NEW_TO_YOU,
} from '@/lib/marking/controlState';
import useControlState from '@/lib/marking/useControlState';

const ON_IT: ControlState = { kind: 'watchlist', onWatchlist: true };

/** What the server knew of a pick (`own`), as the marking controls take it */
export const streamedState = ({ own }: BingePick): ControlState =>
  own === 'watchlist' ? ON_IT : NEW_TO_YOU;

/** On the viewer's watchlist now, a press anywhere in this tab included */
export const useSaved = (pick: BingePick): boolean =>
  isOnWatchlist(useControlState(pick.series.id, streamedState(pick)));
