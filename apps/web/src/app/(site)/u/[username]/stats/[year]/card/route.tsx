import type { NextRequest } from 'next/server';
import { getViewer } from '@/auth/viewer';
import { isUnavailable } from '@/lib/cache/unavailable';
import { getStatsClock } from '@/lib/stats/clock';
import { getStatsUser } from '@/lib/stats/loaders';
import {
  CARD_CONTENT_TYPE,
  cardYearMessage,
  parseCardRequest,
  privateCardCacheControl,
} from '../_card/cardRequest';
import { exactUser, isCardUsername } from '../_card/cardUser';
import { renderCardImage } from '../_card/renderCard';

/**
 * `GET /u/{username}/stats/{year}/card?format=story|square&theme=dark|colour`:
 * the share card as a JPEG, 1080 × 1080 (default) or 1080 × 1920. Protected:
 * only the signed-in profile owner can render or download their own share
 * cards (image generation is compute-heavy). The bytes are still cached per
 * user + year + variant on the server (`renderCardImage`).
 *
 * - 401: signed out (never renders).
 * - 403: signed in as another user (never renders).
 * - 400: an unknown `format` or `theme`, any other query key, or a
 *   repeated key (a missing one is the default).
 * - 404: a param that isn't a user's exact username, an unknown user, a year
 *   without a page or episodes, or a year without its card yet (the year in
 *   progress before December: "No card for 2026 before December"). Not
 *   cached: December comes, the user marks.
 * - 503: the API didn't answer; never cached.
 */
export async function GET(
  request: NextRequest,
  { params }: Readonly<{ params: Promise<{ username: string; year: string }> }>,
) {
  const viewer = await getViewer(request);
  if (!viewer) {
    return text('Unauthorized', 401);
  }
  const { username, year: yearParam } = await params;
  if (!isCardUsername(username)) {
    return text('Not found', 404);
  }
  const rawUser = await getStatsUser(username);
  if (isUnavailable(rawUser)) {
    return text('Stats are unavailable right now', 503);
  }
  const owner = exactUser(username, rawUser);
  if (!owner) {
    return text('Not found', 404);
  }
  if (owner.id !== viewer.id) {
    return text('Forbidden', 403);
  }
  const parsed = parseCardRequest(yearParam, request.nextUrl.searchParams);
  if (!parsed.ok) {
    return text(parsed.message, parsed.status);
  }
  const { format, theme, year } = parsed.request;
  const notYet = cardYearMessage(year, await getStatsClock(year));
  if (notYet) {
    return text(notYet, 404);
  }
  const result = await renderCardImage(username, year, format, theme);
  if (result === 'not-found') {
    return text('Not found', 404);
  }
  if (result === 'unavailable') {
    return text('Stats are unavailable right now', 503);
  }
  return new Response(result.image, {
    headers: {
      'Cache-Control': privateCardCacheControl(result.degraded),
      'Content-Type': CARD_CONTENT_TYPE,
    },
  });
}

const text = (body: string, status: number) =>
  new Response(body, {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8',
    },
    status,
  });
