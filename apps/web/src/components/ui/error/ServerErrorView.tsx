import { SERVER_ERROR_SCENE } from '@tvseri.es/constants';
import type { ReactNode } from 'react';

import ErrorState from './ErrorState';
import HomeButton from './HomeButton';
import { SERVER_ERROR_STILL } from './serverErrorStill';

/**
 * The 500: S05E00 · Something broke, Try again and Home, and the
 * Error ID (the server's `digest`) so a report can be matched to the log.
 *
 * @example
 * <ServerErrorView errorId={digest} header={<Header />} retry={<RetryButton onClick={tryAgain} />} />
 */
export default function ServerErrorView({
  errorId,
  header,
  retry,
}: Readonly<{ errorId?: string; header?: ReactNode; retry: ReactNode }>) {
  const actions = (
    <>
      {retry}
      <HomeButton />
    </>
  );
  const footnote = errorId
    ? `Error ID ${errorId} · quote it if you write to us`
    : undefined;
  return (
    <ErrorState
      actions={actions}
      body={SERVER_ERROR_SCENE.body}
      code={SERVER_ERROR_SCENE.code}
      footnote={footnote}
      header={header}
      kicker={SERVER_ERROR_SCENE.kicker}
      still={SERVER_ERROR_STILL}
      title={SERVER_ERROR_SCENE.title}
    />
  );
}
