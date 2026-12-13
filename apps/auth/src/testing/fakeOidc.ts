import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { fakeGoogleKey } from './fakeGoogle';

type FakeKey = ReturnType<typeof fakeGoogleKey>;

/**
 * A stand-in OIDC issuer (Google, Apple) on a local port: discovery and a
 * JWKS we can change. Its tokens may name another issuer: OpenAuth's OIDC
 * provider reads the discovery here and doesn't check `iss`.
 */
export async function startFakeOidc() {
  let discoveryFailures = 0;
  let keys: FakeKey[] = [];
  const server: Server = createServer((req, res) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.url === '/.well-known/openid-configuration') {
      if (discoveryFailures-- > 0) {
        return send(503, { error: 'unavailable' });
      }
      return send(200, {
        authorization_endpoint: `${issuer}/authorize`,
        issuer,
        jwks_uri: `${issuer}/jwks`,
      });
    }
    if (req.url === '/jwks') {
      return send(200, { keys: keys.map((key) => key.jwk) });
    }
    return send(404, {});
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const issuer = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    close: () => new Promise((resolve) => server.close(resolve)),
    failDiscovery: (times: number) => {
      discoveryFailures = times;
    },
    issuer,
    useKeys: (next: FakeKey[]) => {
      keys = next;
    },
  };
}
