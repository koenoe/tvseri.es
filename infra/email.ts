/// <reference path="../.sst/platform/config.d.ts" />

import { domain, zone } from './dns';

/** Only SES sends as this domain (`@tvseri.es/utils/email`) */
const SPF = 'v=spf1 include:amazonses.com ~all';

// The zone id is set in CI only; without it (a worktree's `sst dev`) the
// adapter looks the zone up by name, for the Email's records and the SPF
const dns = sst.aws.dns({ zone });

export const email = new sst.aws.Email('Email', {
  dmarc: 'v=DMARC1; p=quarantine; adkim=s; aspf=s;',
  dns,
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
// No other TXT exists on any stage's domain; the adapter doesn't overwrite,
// so a deploy fails loudly rather than replacing one set elsewhere.
dns.createRecord('EmailSpf', { name: domain, type: 'TXT', value: SPF }, {});

/**
 * Sending our mail (the sign-in code from the issuer, a passkey added from
 * the API), not managing SES. Any identity of the account: an account in
 * the SES sandbox also checks the recipient's identity.
 */
export const emailSender = new sst.Linkable('EmailSender', {
  include: [
    sst.aws.permission({
      actions: ['ses:SendEmail'],
      resources: [
        $interpolate`arn:aws:ses:${aws.getRegionOutput().region}:${aws.getCallerIdentityOutput().accountId}:identity/*`,
        email.nodes.configurationSet.arn,
      ],
    }),
  ],
  properties: {
    sender: email.sender,
  },
});
