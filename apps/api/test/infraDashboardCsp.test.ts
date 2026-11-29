import { describe, expect, it } from 'vitest';

import { buildDashboardCsp } from '../../../infra/dashboardCsp';

describe('dashboard CSP', () => {
  it('is pinned for production', () => {
    expect(
      buildDashboardCsp({
        apiUrl: 'https://api.tvseri.es',
        authUrl: 'https://auth.tvseri.es',
      }),
    ).toBe(
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self' https://api.tvseri.es https://auth.tvseri.es",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ].join('; '),
    );
  });

  it("allows a PR stage's own API and issuer, as origins", () => {
    expect(
      buildDashboardCsp({
        apiUrl: 'https://api.pr-12.dev.tvseri.es/',
        authUrl: 'https://auth.pr-12.dev.tvseri.es/path',
      }),
    ).toContain(
      "connect-src 'self' https://api.pr-12.dev.tvseri.es https://auth.pr-12.dev.tvseri.es;",
    );
  });

  // The local proxy path would otherwise leave the API out of the policy
  it('refuses a relative API URL', () => {
    expect(() =>
      buildDashboardCsp({ apiUrl: '/_api', authUrl: 'https://auth.tvseri.es' }),
    ).toThrow();
  });
});
