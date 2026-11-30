/**
 * The token refresh wants a client key in place of a bearer: Disney+'s own
 * key for its web app ("disney&browser&1.0.0", base64), shipped in the
 * page's SDK config to every visitor and quoted in many open-source tools.
 * It names the app, not the viewer: no secret.
 */
export const DISNEY_CLIENT_KEY =
  'ZGlzbmV5JmJyb3dzZXImMS4wLjA.Cu56AgSfBTDag5NiRA81oLHkDZfu5L3CKadnefEAY84';
