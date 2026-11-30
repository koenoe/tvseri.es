import ErrorState from './ErrorState';
import HomeButton from './HomeButton';
import RefreshButton from './RefreshButton';
import { DATA_DOWN_STILL } from './stills';

/**
 * Data down: the API or TMDB isn't answering. S05E03 · Can’t load series,
 * Try again and Home. A page renders it itself, so Try again refreshes the
 * route.
 */
export default function DataDownView() {
  const actions = (
    <>
      <RefreshButton />
      <HomeButton />
    </>
  );
  return (
    <ErrorState
      actions={actions}
      body="TMDB, where our series info comes from, isn’t answering. Your watch history is safe. Try again in a minute."
      code="S05E03"
      kicker="Can’t load series"
      still={DATA_DOWN_STILL}
      title="Our series data is on a break."
    />
  );
}
