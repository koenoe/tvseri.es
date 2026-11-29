/**
 * The dashboard's Content Security Policy (served by infra/dashboard.ts).
 * The dashboard keeps an admin refresh token in localStorage, so the policy
 * allows no script but its own bundle and sends data only to its own API
 * and auth server.
 *
 * - style-src allows inline styles: a static site has no per-response
 *   nonce, and Radix's scroll lock, vaul's drawer and ui/chart.tsx
 *   all add `<style>` elements at runtime
 * - img-src allows data: for the logo, which Vite inlines as an SVG
 * - connect-src: the metrics API, and the issuer for token exchange,
 *   refresh, revoke and its JWKS (the issuer serves `jwks_uri` on its own
 *   origin)
 * - form-action 'none': there are no forms; sign-in is a top-level
 *   navigation to the issuer, which CSP doesn't govern
 */
export const buildDashboardCsp = ({
  apiUrl,
  authUrl,
}: Readonly<{ apiUrl: string; authUrl: string }>) =>
  [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    // `new URL` throws on a relative URL (the local `/_api` proxy path),
    // which would otherwise drop the API from the policy silently
    `connect-src 'self' ${new URL(apiUrl).origin} ${new URL(authUrl).origin}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
