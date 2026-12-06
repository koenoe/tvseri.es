import 'server-only';

import type { NextRequest } from 'next/server';

import { checkToken, verifyToken } from './requestSession';
import type { Viewer } from './viewer';

/**
 * The client the native app signs in as: its tokens carry it as `aud`, and
 * only those open `/api/app/*`. A token the website or the dashboard was
 * given is refused there, so a leaked browser token can't read as the app.
 */
const APP_AUDIENCE = 'ios';

const BEARER = /^Bearer ([^\s,]+)$/i;

/**
 * Who an app request's Bearer token belongs to: `missing` without one,
 * `refused` when it doesn't verify or isn't the app's, `unavailable` when
 * the auth server's keys can't be reached. Read-only, like every route
 * handler: the app refreshes its own tokens (no proxy, no cookie).
 */
type BearerViewer = Readonly<
  | { kind: 'viewer'; viewer: Viewer }
  | { kind: 'missing' }
  | { kind: 'refused' }
  | { kind: 'unavailable' }
>;

export async function readBearer(req: NextRequest): Promise<BearerViewer> {
  const accessToken = BEARER.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!accessToken) {
    return { kind: 'missing' };
  }
  const verdict = await verifyToken(accessToken, 'RouteHandler', checkToken);
  if (verdict.kind !== 'user') {
    return verdict;
  }
  return verdict.audience === APP_AUDIENCE
    ? { kind: 'viewer', viewer: { ...verdict.subject, accessToken } }
    : { kind: 'refused' };
}
