import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

import {
  UnknownSeriesError,
  UnknownWatchProviderError,
} from '@/lib/catalogue/forWrite';
import { InvalidCursorError } from '@/lib/db/cursor';
import { ProfileUpdateConflictError } from '@/lib/db/user';
import { IncompletePoolError } from '@/lib/duration';
import {
  PasskeyConflict,
  PasskeyNotFound,
  PasskeyRefused,
} from '@/lib/passkeys/errors';
import {
  NoSeasonsError,
  SeasonNotAiredError,
  TooManyEpisodesError,
} from '@/lib/watchLog/errors';

type ErrorClass = new (...args: never[]) => Error;

const STATUSES: ReadonlyArray<readonly [ErrorClass, ContentfulStatusCode]> = [
  [InvalidCursorError, 400],
  [NoSeasonsError, 400],
  [SeasonNotAiredError, 400],
  [PasskeyRefused, 400],
  [PasskeyNotFound, 404],
  [UnknownSeriesError, 404],
  [UnknownWatchProviderError, 400],
  [PasskeyConflict, 409],
  [ProfileUpdateConflictError, 409],
  [TooManyEpisodesError, 413],
  [IncompletePoolError, 503],
];

/**
 * The data layer's error as the HTTPException its route answers with, same
 * message; undefined for any other error. The lib code stays free of HTTP.
 */
export const toHttpException = (error: Error): HTTPException | undefined => {
  const status = STATUSES.find(([errorClass]) => error instanceof errorClass);
  return status && new HTTPException(status[1], { message: error.message });
};
