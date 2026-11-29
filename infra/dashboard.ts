/// <reference path="../.sst/platform/config.d.ts" />

import { apiRouter } from './api';
import { auth } from './auth';
import { buildDashboardCsp } from './dashboardCsp';
import { domain, zone } from './dns';

const PROD_API_URL = 'https://api.tvseri.es';
const PROD_AUTH_URL = 'https://auth.tvseri.es';

const useProdApi = process.env.DASHBOARD_USE_PROD_API === '1';
const useProxy = $app.stage !== 'production' && !$app.stage.startsWith('pr-');

const apiBaseUrl = useProdApi ? PROD_API_URL : apiRouter.url;
// Empty string = no proxy (vite.config.ts checks truthiness)
const apiProxy = useProxy ? apiBaseUrl : '';
const apiUrl = useProxy ? '/_api' : apiBaseUrl;
const authUrl = useProdApi ? PROD_AUTH_URL : auth.url;

new sst.aws.StaticSite('Dashboard', {
  build: {
    command: 'pnpm run build',
    output: 'dist',
  },
  dev: {
    command: 'pnpm run dev',
  },
  domain: {
    dns: sst.aws.dns({
      zone,
    }),
    name: `dashboard.${domain}`,
  },
  environment: {
    API_PROXY: apiProxy,
    VITE_API_URL: apiUrl,
    VITE_AUTH_URL: authUrl,
  },
  path: 'apps/dashboard',
  transform: {
    // In the CDN transform, so the policy exists only where SST builds a
    // distribution: `sst dev` serves the site from Vite and builds none. The
    // global Distribution transform in sst.config.ts leaves
    // defaultCacheBehavior alone, so this survives it.
    cdn: (args) => {
      const headers = new aws.cloudfront.ResponseHeadersPolicy(
        'DashboardHeaders',
        {
          comment: 'Dashboard CSP and security headers',
          securityHeadersConfig: {
            contentSecurityPolicy: {
              contentSecurityPolicy: $resolve([apiBaseUrl, authUrl]).apply(
                ([api, authOrigin]) =>
                  buildDashboardCsp({ apiUrl: api, authUrl: authOrigin }),
              ),
              override: true,
            },
            contentTypeOptions: { override: true },
            referrerPolicy: {
              override: true,
              referrerPolicy: 'strict-origin-when-cross-origin',
            },
          },
        },
      );
      args.defaultCacheBehavior = $resolve({
        behavior: args.defaultCacheBehavior,
        responseHeadersPolicyId: headers.id,
      }).apply(({ behavior, responseHeadersPolicyId }) => ({
        ...behavior,
        responseHeadersPolicyId,
      }));
    },
  },
});
