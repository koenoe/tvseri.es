/// <reference path="../../.sst/platform/config.d.ts" />

/**
 * What the app tells its members: their phones, what they stopped, what they
 * have been told, and what happened that they still have to hear. Read once a
 * minute by the clock (infra/notify.ts) through `due`.
 */
export const notifications = new sst.aws.Dynamo('Notifications', {
  fields: {
    // As apps/api/src/lib/db/notifications writes them. Never change these
    // fields or the index to "match" anything: that rebuilds the index or
    // replaces the table.
    nextAt: 'string', // ISO moment the clock looks at the member next
    onPk: 'string', // ON (constant; only while the member has a phone)
    pk: 'string', // USER#{userId}, or TOKEN#{sha256 of a phone's token}
    // USER#{userId} / MEMBER: off (string set), since (epoch ms), zone, onPk,
    //   nextAt
    // USER#{userId} / TOLD: servedAt, told (lib/notify/plan.ts)
    // USER#{userId} / DEVICE#{sha256 of token}: token, environment,
    //   updatedAt, ttl
    // USER#{userId} / EVENT#{kind}#{subject}: at, event, sentAt, ttl
    // TOKEN#{sha256 of token} / TOKEN: userId, ttl (whose phone it is now)
    sk: 'string',
  },
  globalIndexes: {
    // Sparse: members with a phone, by when they are looked at next. Keys
    // only: the clock reads the member itself.
    due: {
      hashKey: 'onPk',
      projection: 'keys-only',
      rangeKey: 'nextAt',
    },
  },
  primaryIndex: { hashKey: 'pk', rangeKey: 'sk' },
  // Phones that stopped registering and events long told; DynamoDB sweeps
  // within 48 h of expiry
  ttl: 'ttl',
});
