import { NOT_FOUND_SCENE } from '@tvseri.es/constants';
import type { ReactNode } from 'react';

import ErrorState from './ErrorState';
import HomeButton from './HomeButton';
import NotFoundPosters from './NotFoundPosters';
import NotFoundSearch from './NotFoundSearch';
import type { NotFoundShow } from './notFoundShow';
import type { NotFoundStill } from './notFoundStills';
import PickOneButton from './PickOneButton';

/** The body offers the pick only beside its button */
const BODY = NOT_FOUND_SCENE.body;
const BODY_WITH_PICK = NOT_FOUND_SCENE.bodyWithPick;

/**
 * The 404: S04E04 · Page not found, the still's own headline, a search field
 * prefilled from the URL, Pick one for me, Home and five trending posters new
 * to the viewer. Without trending shows (the API is down) the pick, the
 * posters and the sentence that offers the pick are left out: no error
 * inside the error page.
 *
 * @example
 * <NotFoundView header={<Header />} shows={await loadTrending()} still={still} />
 */
export default function NotFoundView({
  header,
  shows = [],
  still,
}: Readonly<{
  header?: ReactNode;
  /** The trending pool: the first five are drawn, Pick one draws from all. */
  shows?: ReadonlyArray<NotFoundShow>;
  still: NotFoundStill;
}>) {
  // the same array as the posters' pool, so the payload carries it once
  const actions = (
    <>
      {shows.length > 0 ? <PickOneButton shows={shows} /> : null}
      <HomeButton />
    </>
  );
  const discovery =
    shows.length > 0 ? <NotFoundPosters pool={shows} /> : undefined;
  const body = shows.length > 0 ? BODY_WITH_PICK : BODY;
  return (
    <ErrorState
      actions={actions}
      body={body}
      code={NOT_FOUND_SCENE.code}
      discovery={discovery}
      header={header}
      kicker={NOT_FOUND_SCENE.kicker}
      search={<NotFoundSearch />}
      still={still}
      title={still.headline}
    />
  );
}
