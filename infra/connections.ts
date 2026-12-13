/// <reference path="../.sst/platform/config.d.ts" />

/**
 * A viewer's linked streaming services. Sign-ins live encrypted apart from the
 * user record so access stays narrow; the key also seals Apple refresh tokens
 * (service `apple`, kept for account deletion's revoke) and nothing else, and
 * every ciphertext carries the user and the service in its encryption
 * context, which scopes who may open what.
 */

export const connections = new sst.aws.Dynamo('Connections', {
  fields: {
    // As apps/api/src/lib/db/connections writes them. Never change these
    // fields to "match" anything: that rebuilds the table.
    // Primary key. Connection items: USER#{userId} / SERVICE#{service}.
    // Link code items: CODE#{code} / CODE.
    // The native apps' config record (one): CONFIG#app / CONFIG, with
    // value (AppConfigSchema), version and updatedAt (lib/db/appConfig.ts).
    // Live code pointer (one per user): USER#{userId} / LINKCODE.
    // App Attest (lib/db/appAttest.ts): an iOS install's attested key,
    // ATTEST#KEY#{keyId} / KEY, with publicKey, counter, env, receipt,
    // createdAt and ttl (pushed on by each assertion); a spent challenge,
    // ATTEST#CHALLENGE#{sha256} / USED, with ttl.
    pk: 'string',
    sk: 'string',

    // Connection data fields:
    // secret: 'string',   the service session, envelope-encrypted
    //                     (v1.<wrapped data key>.<iv>.<tag>.<ciphertext>)
    // profileId: 'string', profileName: 'string',
    // status: 'string', createdAt: 'number', via: 'string',
    // latestTitle, latestEpisodeTitle, latestWatchedAt, total,
    // lastSyncedAt: 'number' (null until the first sync).
    // The sync worker's: syncRunId (the run that may write the session and
    // finish), syncedThrough: 'number', recheckedWith: 'number' (the matcher
    // version the open review entries were last re-checked with).
    // Sync run items: USER#{userId} / SYNC#{service}: userId, service, sync
    // (the last run: state, runId, chainId, checkpoint, counts; sync.cursor,
    // a cursor-paged history's next page {page, token}).
    // Review entries: USER#{userId} / UNRESOLVED#{service}#{id}; resolved
    // or dismissed ones move to USER#{userId} / CLOSED#{service}#{id}; the
    // open count: USER#{userId} / UNRESOLVEDCOUNT#{service}.
    //
    // Link code items: userId: 'string', service: 'string',
    // expiresAt: 'number', ttl: 'number'
    // Live code pointer: code: 'string', expiresAt: 'number', ttl: 'number'
    // Link attempts, per hour (a right code gives its slot back): LINKFAIL#ALL#{hour} / LINKFAIL and
    // LINKFAIL#ADDR#{address hash}#{hour} / LINKFAIL, n: 'number',
    // ttl: 'number'
  },
  primaryIndex: {
    hashKey: 'pk',
    rangeKey: 'sk',
  },
  // Link codes, pointers, failed-attempt counters, spent attest challenges
  // and long-unused attest keys die by TTL; DynamoDB
  // sweeps them within 48h of expiry, so reads check expiresAt (or the
  // hour in the key) themselves
  ttl: 'ttl',
});

/** This SST has no KMS component yet, so the key is native, wrapped to link. */
const connectionsKmsKey = new aws.kms.Key('ConnectionsKey', {
  deletionWindowInDays: 7,
  description:
    'tvseri.es: encrypted streaming-service sign-ins and Apple refresh tokens only',
  // A new key version yearly; KMS keeps the old ones, so stored sessions
  // still open
  enableKeyRotation: true,
});

/**
 * The API and the auth issuer may only wrap a fresh data key per stored
 * sign-in (packages/utils/src/sealedSecret.ts). Neither reads one back: only
 * the sync worker may open streaming sessions (infra/connectionSync.ts), and
 * only account deletion Apple's tokens (infra/deleteAccount.ts).
 */
export const connectionsKey = new sst.Linkable('ConnectionsKey', {
  include: [
    sst.aws.permission({
      actions: ['kms:GenerateDataKey'],
      resources: [connectionsKmsKey.arn],
    }),
  ],
  properties: {
    keyId: connectionsKmsKey.keyId,
  },
});

/** The encryption-context key a sealed secret's service sits under */
const SERVICE_CONTEXT = 'kms:EncryptionContext:service';

/** kms:Decrypt for one side of the key: Apple's tokens, or every other service's */
export const connectionsDecrypt = (
  side: 'apple' | 'streaming',
): sst.aws.FunctionArgs['permissions'] => [
  {
    actions: ['kms:Decrypt'],
    conditions: [
      {
        test: side === 'apple' ? 'StringEquals' : 'StringNotEquals',
        values: ['apple'],
        variable: SERVICE_CONTEXT,
      },
    ],
    resources: [connectionsKmsKey.arn],
  },
];
