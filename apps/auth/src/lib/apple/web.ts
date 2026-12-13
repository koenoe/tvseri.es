import type { OidcWrappedConfig } from '@openauthjs/openauth/provider/oidc';

/**
 * The website's Apple flow, for OpenAuth's `AppleOidcProvider`: Apple
 * supports `code id_token` (never the provider's default, `id_token` alone),
 * and shares the name and email only by `form_post`, which the provider's
 * POST callback takes. The code is traded in `success` (`complete.ts`).
 */
export const appleWebOptions = (servicesId: string): OidcWrappedConfig => ({
  clientID: servicesId,
  query: { response_mode: 'form_post', response_type: 'code id_token' },
  scopes: ['name', 'email'],
});
