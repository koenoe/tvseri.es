import 'server-only';

import { ApiError, refusesViewer } from '@/lib/api/client';

import { type ActionError, actionError } from './result';

type ByCode<E extends string> = Readonly<{ code: string; error: E }>;

/**
 * An API status's error word, or words only for given API error `code`s
 * (one status can carry several: a 409 is a taken passkey or a full list)
 */
type Override<E extends string> = E | ByCode<E> | ReadonlyArray<ByCode<E>>;

type StatusMap<E extends string> = Readonly<
  Partial<Record<number, Override<E>>>
>;

const BASE: StatusMap<ActionError> = {
  401: 'unauthenticated',
  404: 'not-found',
};

function mapped<E extends string>(
  error: ApiError,
  statuses: StatusMap<E>,
): E | ActionError | null {
  const override = statuses[error.status];
  if (typeof override === 'string') {
    return override;
  }
  const byCode = override ? [override].flat() : [];
  const found = byCode.find((entry) => entry.code === error.code);
  if (found) {
    return found.error;
  }
  const base = BASE[error.status];
  return typeof base === 'string' ? base : null;
}

/**
 * An action's answer to a failed API call: the error word for its status
 * (401 signed out, 404 not found, plus the action's own `statuses`, which
 * win), else `failed`, logged under `[label]` with the status only (never
 * the response body); an error that isn't the API's is logged as it is.
 *
 * @example
 * catch (error) {
 *   return apiFailure('plex', error, { 400: 'invalid' });
 * }
 */
export function apiFailure<E extends string = never>(
  label: string,
  error: unknown,
  statuses: StatusMap<E> = {},
) {
  const word = error instanceof ApiError ? mapped(error, statuses) : null;
  if (word && word !== 'failed') {
    return actionError(word);
  }
  console.error(`[${label}]`, error instanceof ApiError ? error.status : error);
  return actionError<ActionError>('failed');
}

/**
 * `apiFailure` for a core that the web's actions and the app's routes share:
 * a session the API refused is thrown, because only the door knows its
 * answer (the app signs a gone account out, an action says
 * `unauthenticated`).
 */
export function coreFailure<E extends string = never>(
  label: string,
  error: unknown,
  statuses: StatusMap<E> = {},
) {
  if (refusesViewer(error)) {
    throw error;
  }
  return apiFailure(label, error, statuses);
}
