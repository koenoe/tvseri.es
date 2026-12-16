import type { SendEmailCommand } from '@aws-sdk/client-sesv2';
import { describe, expect, it, vi } from 'vitest';

const ses = vi.hoisted(() => ({
  configs: [] as unknown[],
  sent: [] as SendEmailCommand[],
}));
vi.mock('@aws-sdk/client-sesv2', async (original) => ({
  ...(await original<typeof import('@aws-sdk/client-sesv2')>()),
  SESv2Client: class {
    constructor(config: unknown) {
      ses.configs.push(config);
    }
    send(command: SendEmailCommand) {
      ses.sent.push(command);
      return Promise.resolve({});
    }
  },
}));

const { sendEmail, sendRawEmail } = await import('./send');

const MESSAGE = {
  html: '<p>Hi “there” ·</p>',
  recipient: 'ana@example.com',
  subject: 'A passkey was added to your tvseri.es account',
  text: 'Hi “there” ·',
};

describe('sendEmail', () => {
  it('sends a text part and an HTML part, UTF-8, from the sender asked for', async () => {
    await sendEmail({ ...MESSAGE, sender: 'auth' });

    const input = ses.sent.at(-1)?.input;
    expect(input?.FromEmailAddress).toBe('tvseri.es <auth@example.com>');
    expect(input?.Destination?.ToAddresses).toEqual(['ana@example.com']);
    expect(input?.Content?.Simple).toEqual({
      Body: {
        Html: { Charset: 'UTF-8', Data: MESSAGE.html },
        Text: { Charset: 'UTF-8', Data: MESSAGE.text },
      },
      Subject: { Charset: 'UTF-8', Data: MESSAGE.subject },
    });
  });

  it('sends a raw message as it is, to the recipient asked for', async () => {
    await sendRawEmail({
      raw: 'From: a\r\n\r\nHi',
      recipient: 'ana@example.com',
    });
    const input = ses.sent.at(-1)?.input;
    expect(new TextDecoder().decode(input?.Content?.Raw?.Data)).toBe(
      'From: a\r\n\r\nHi',
    );
    expect(input?.Destination?.ToAddresses).toEqual(['ana@example.com']);
    expect(input?.FromEmailAddress).toBeUndefined();
  });

  it('sends from no-reply when no sender is asked for', async () => {
    await sendEmail(MESSAGE);
    expect(ses.sent.at(-1)?.input.FromEmailAddress).toBe(
      'tvseri.es <no-reply@example.com>',
    );
  });

  // A hung SES call must not wait out the Lambda's own timeout (auth-35)
  it('gives up on a send after a bounded time, and says so', () => {
    expect(ses.configs).toHaveLength(1);
    expect(ses.configs[0]).toMatchObject({
      requestHandler: {
        connectionTimeout: expect.any(Number),
        requestTimeout: 5_000,
        throwOnRequestTimeout: true,
      },
    });
  });
});
