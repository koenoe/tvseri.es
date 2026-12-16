import { timingSafeEqual } from 'node:crypto';
import { AUTH_EDGE_KEY_HEADER } from '@tvseri.es/constants';
import { ipNetwork } from '@tvseri.es/utils';

/**
 * Code emails across all addresses per UTC day: a spam limit, so nobody can
 * have us mail any number of addresses. It's well above what sign-ins need, so
 * reaching it (email codes pause for everyone until the next day; Google still
 * works) takes a sustained effort from many networks (each sends at most 30 a
 * day). Half of it raises an alarm (infra/auth.ts). SES's production quota,
 * 50,000 a day, is far above it.
 */
export const DAILY_SENDS = 2000;

/**
 * The address that opened the connection to the Lambda (the function URL
 * event's `requestContext.http.sourceIp`), which a caller can't state
 * themselves. `app.ts` sets this header on every request it hands the
 * issuer, replacing any copy that came in.
 */
export const CONNECTION_IP_HEADER = 'x-tvs-connection-ip';

const matcherFor = (edgeKey: string) => {
  const expected = Buffer.from(edgeKey);
  return (req: Request) => {
    const given = Buffer.from(req.headers.get(AUTH_EDGE_KEY_HEADER) ?? '');
    return (
      expected.length > 0 &&
      given.length === expected.length &&
      timingSafeEqual(given, expected)
    );
  };
};

/**
 * Where a code request comes from, for the per-network caps in the patch
 * (10 sends an hour and 30 a day, and 10 tries a day per address), and a
 * passkey sign-in, for its tries an hour (`PASSKEY_SOURCE_TRIES`):
 * - with the edge key (`AUTH_EDGE_KEY_HEADER`, so it came through the auth
 *   router): the viewer's IP address as CloudFront states it
 *   (`CloudFront-Viewer-Address`, `ip:port`, forwarded by the router's
 *   origin request policy);
 * - otherwise, or without a usable viewer address: the connection's own
 *   address. Behind CloudFront that's one of its many egress addresses, so
 *   a missing key loosens the cap instead of locking anyone out;
 * - with neither (local runs): no source, so no per-network cap. The
 *   address's own limits and the daily ceiling still apply.
 * The address counts by its network (`ipNetwork`): an IPv6 one by its /48,
 * so one home's or server's /56 can't spend the daily ceiling within the
 * hour as 256 separate /64 sources.
 */
export function sendSourceFor(edgeKey: string) {
  const fromEdge = matcherFor(edgeKey);
  return (req: Request): string | undefined => {
    const viewer = fromEdge(req) ? viewerNetwork(req) : undefined;
    if (viewer) {
      return viewer;
    }
    const connection = ipNetwork(req.headers.get(CONNECTION_IP_HEADER) ?? '');
    return connection ? `connection:${connection}` : undefined;
  };
}

/**
 * Logs once per container when a request carries CloudFront's viewer
 * address but not the right edge key: the router isn't adding it (or the
 * issuer has another value), so code sends only count by connection. Says
 * nothing about the key or the address.
 */
export function edgeKeyCheck(edgeKey: string) {
  const fromEdge = matcherFor(edgeKey);
  let warned = false;
  return (req: Request) => {
    if (
      warned ||
      !req.headers.has('cloudfront-viewer-address') ||
      fromEdge(req)
    ) {
      return;
    }
    warned = true;
    console.warn(
      'AUTH EDGE KEY MISSING: a request came through CloudFront without the edge key; code sends count by connection only',
    );
  };
}

function viewerNetwork(req: Request): string | undefined {
  const header = req.headers.get('cloudfront-viewer-address')?.trim();
  const port = header?.lastIndexOf(':') ?? -1;
  return header && port > 0 ? ipNetwork(header.slice(0, port)) : undefined;
}
