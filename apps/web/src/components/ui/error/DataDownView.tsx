import { DATA_DOWN_SCENE } from '@tvseri.es/constants';
import { DATA_DOWN_STILL } from './dataDownStill';
import ErrorState from './ErrorState';
import HomeButton from './HomeButton';
import RefreshButton from './RefreshButton';

/**
 * Data down: the API or TMDB isn't answering. A page renders it itself, so Try
 * again refreshes the route.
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
      body={DATA_DOWN_SCENE.body}
      code={DATA_DOWN_SCENE.code}
      kicker={DATA_DOWN_SCENE.kicker}
      still={DATA_DOWN_STILL}
      title={DATA_DOWN_SCENE.title}
    />
  );
}
