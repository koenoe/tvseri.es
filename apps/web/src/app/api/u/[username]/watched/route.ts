import { type WatchSource, WatchSourceSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { privateJson } from '@/app/api/_lib/answers';
import { routeViewer } from '@/auth/viewerContext';
import { jumpRange, parseMonthKey } from '@/lib/profile/diary';
import { loadHistoryTimeZone, loadNewerMonth } from '@/lib/profile/history';
import { loadHistoryPage } from '@/lib/profile/pages';
import { viewerRoute } from '../../../handlers';
import requireProfile from '../../requireProfile';

type Context = Readonly<{ params: Promise<{ username: string }> }>;

/** A query value that must be a month when present: `undefined` absent, null malformed */
function monthParam(search: URLSearchParams, name: string) {
  const value = search.get(name);
  return value === null ? undefined : parseMonthKey(value);
}

const badRequest = () =>
  privateJson(
    {
      error:
        'month and within take one YYYY-MM month; from, one source (WATCH_SOURCES)',
    },
    400,
  );

/** `from` when present: a source, else null (malformed) */
function fromParam(search: URLSearchParams): WatchSource | undefined | null {
  const value = search.get('from');
  if (value === null) {
    return undefined;
  }
  return v.is(WatchSourceSchema, value) ? value : null;
}

/**
 * The History diary's pages after the first:
 * - `month` (a jumped list): everything up to the end of that month, the
 *   range derived again on every page, because a cursor continues only
 *   under the range it came from;
 * - `within` ("Newer: April 2024", the page above): that whole month, with
 *   the month above it as `prevCursor`. It wins over `month`, which stays
 *   in the list's endpoint for the pages below;
 * - `from` (Came from): only that source's watches, on every page of both.
 */
export const GET = viewerRoute(async (viewer, req, { params }: Context) => {
  const search = req.nextUrl.searchParams;
  const month = monthParam(search, 'month');
  const within = monthParam(search, 'within');
  const from = fromParam(search);
  if (month === null || within === null || from === null) {
    return badRequest();
  }
  const { username } = await params;
  const gate = await requireProfile(routeViewer(viewer, req), username);
  if (gate instanceof Response) {
    return gate;
  }
  if (within) {
    return Response.json(await loadNewerMonth(gate, within, from));
  }
  // a jump's range ends at the month's end in the profile owner's zone
  const range = month
    ? jumpRange(month, await loadHistoryTimeZone(gate.userId))
    : {};
  const page = await loadHistoryPage({
    ...gate,
    ...range,
    cursor: search.get('cursor'),
    ...(from ? { from } : {}),
    limit: 100,
  });
  return Response.json(page);
});
