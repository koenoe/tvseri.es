import { CloudFrontClient } from '@aws-sdk/client-cloudfront';
import { LambdaClient } from '@aws-sdk/client-lambda';
import { SQSClient } from '@aws-sdk/client-sqs';
import { pinTestClock } from '@tvseri.es/utils/pinTestClock';
import { afterEach, beforeEach, vi } from 'vitest';

import { sqsMessages } from './db';
import { fakeFetch } from './fakeHttp';
import { resetTestState } from './state';

// Every test starts on the same odd day, not the machine's (see pinTestClock)
pinTestClock();

vi.mock('@/lib/db/client', async () => ({
  default: (await import('./db')).db,
}));

// The upstream retry's fixed 250 ms pause is the one real wait ~40 tests sat
// through on a failing TMDB. Nothing here reads it: the retry's budget check
// is the constants' arithmetic (upstreamPolicy.property.test.ts), and no test
// asserts on the pause itself. Any other sleep stays real.
vi.mock('@tvseri.es/utils', async (original) => {
  const utils = await original<typeof import('@tvseri.es/utils')>();
  const { UPSTREAM_RETRY_DELAY } = await import('@/constants');
  return {
    ...utils,
    sleep: (ms: number) =>
      ms === UPSTREAM_RETRY_DELAY ? Promise.resolve() : utils.sleep(ms),
  };
});

// OpenAuth's token check is the auth issuer boundary: a test token is
// `test-token:<userId>` (role `user`) or `test-token:<userId>:admin`, issued
// to the website unless a client follows (`test-token:<userId>:<role>:<client>`),
// signed in just now unless a time follows (`…:<client>:<epoch seconds>`,
// or `none` for a token from before the claim)
vi.mock('@openauthjs/openauth/client', () => ({
  createClient: () => ({
    verify: async (_subjects: unknown, token: string) => {
      const [prefix, id, role = 'user', aud = 'website', signedIn] =
        token.split(':');
      if (prefix !== 'test-token' || !id) {
        return { err: new Error('invalid token') };
      }
      const signedInAt =
        signedIn === undefined
          ? Math.floor(Date.now() / 1000)
          : signedIn === 'none'
            ? undefined
            : Number(signedIn);
      return {
        aud,
        subject: {
          properties: {
            id,
            role,
            ...(signedInAt !== undefined && { signedInAt }),
          },
          type: 'user',
        },
      };
    },
  }),
}));

type SqsInput = Readonly<{
  QueueUrl?: string;
  MessageBody?: string;
  DelaySeconds?: number;
  Entries?: ReadonlyArray<Readonly<{ MessageBody?: string }>>;
}>;

vi.spyOn(SQSClient.prototype, 'send').mockImplementation((async (
  command: Readonly<{ input: SqsInput }>,
) => {
  const { DelaySeconds, Entries, MessageBody, QueueUrl } = command.input;
  for (const entry of Entries ?? [{ MessageBody }]) {
    sqsMessages.push({
      body: JSON.parse(entry.MessageBody ?? 'null'),
      queueUrl: String(QueueUrl),
      ...(DelaySeconds !== undefined && { delaySeconds: DelaySeconds }),
    });
  }
  return { Failed: [], Successful: [] };
}) as never);

// SES is the mail boundary: a sent message lands in `sentEmails`; a test
// that wants a failed send rejects the next one (`mockRejectedValueOnce`)
vi.mock('@tvseri.es/utils/email', async (original) => {
  const { sentEmails } = await import('./db');
  return {
    ...(await original<typeof import('@tvseri.es/utils/email')>()),
    sendEmail: vi.fn(
      async (message: (typeof sentEmails)[number] & { sender?: string }) => {
        sentEmails.push(message);
      },
    ),
  };
});

vi.stubGlobal('fetch', fakeFetch);

beforeEach(() => {
  resetTestState();
  // The image Lambda (colours, logo checks) is not there in tests: a call
  // fails, as an unreachable Lambda does; a test that needs an answer mocks it
  vi.spyOn(LambdaClient.prototype, 'send').mockRejectedValue(
    new Error('No Lambda in tests'),
  );
  // No CDN in tests: a purge is accepted; a test that checks it spies again
  vi.spyOn(CloudFrontClient.prototype, 'send').mockResolvedValue({
    Invalidation: { Id: 'test' },
  } as never);
});

afterEach(() => {
  vi.useRealTimers();
});
