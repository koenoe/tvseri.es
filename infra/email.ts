/// <reference path="../.sst/platform/config.d.ts" />

import { domain, zone } from './dns';

/** Only SES sends as this domain (the sign-in codes; apps/auth/src/lib/email.ts) */
const SPF = 'v=spf1 include:amazonses.com ~all';

export const email = new sst.aws.Email('Email', {
  dmarc: 'v=DMARC1; p=quarantine; adkim=s; aspf=s;',
  dns: sst.aws.dns({
    zone,
  }),
  // Our own envelope sender (MX and SPF records made by SST), so SPF passes
  // for our domain, not amazonses.com: Apple's Private Email Relay checks
  // it. Should the MX break, SES falls back to its own domain rather than
  // refusing the mail (SST's default, USE_DEFAULT_VALUE).
  mailFrom: {
    domain: `mail.${domain}`,
  },
  sender: domain,
});

// SPF on the sending domain itself, which the relay's source check reads.
// `~all` rather than `-all`: the apex has no other mail record today, but a
// later sender (a newsletter) shouldn't be refused before it's added here.
// No other TXT exists on any stage's domain; without `allowOverwrite`, a
// deploy fails loudly rather than replacing one set elsewhere.
new aws.route53.Record('EmailSpfRecord', {
  name: domain,
  records: [SPF],
  ttl: 3600,
  type: 'TXT',
  zoneId: zone,
});
