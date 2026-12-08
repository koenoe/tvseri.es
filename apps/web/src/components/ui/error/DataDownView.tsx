import { ERROR_SCENES } from '@tvseri.es/constants';

import ErrorState from './ErrorState';
import HomeButton from './HomeButton';
import RefreshButton from './RefreshButton';
import { DATA_DOWN_STILL } from './stills';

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
      body={ERROR_SCENES.dataDown.body}
      code={ERROR_SCENES.dataDown.code}
      kicker={ERROR_SCENES.dataDown.kicker}
      still={DATA_DOWN_STILL}
      title={ERROR_SCENES.dataDown.title}
    />
  );
}
