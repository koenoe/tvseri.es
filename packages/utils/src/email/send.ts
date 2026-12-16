import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { awsHttpOptions } from '@tvseri.es/constants';
import { Resource } from 'sst';

// A retry after a send that timed out but went through sends the mail
// twice; 5 s leaves SES's slower moments alone
const client = new SESv2Client({ requestHandler: awsHttpOptions(5_000) });

// Without a charset SES treats the content as 7-bit ASCII; the copy has
// typographic quotes and a middle dot.
const CHARSET = 'UTF-8';

/**
 * Sends one message through SES v2 `Simple` content: SES builds the MIME
 * (`multipart/alternative`, the text part first, then the HTML part). From
 * `tvseri.es <no-reply@…>` unless a sender is given (the code email: `auth`).
 * Needs the `EmailSender` link (infra/email.ts).
 */
export const sendEmail = async ({
  html,
  recipient,
  sender,
  subject,
  text,
}: Readonly<{
  html: string;
  recipient: string;
  sender?: string;
  subject: string;
  text: string;
}>) => {
  await client.send(
    new SendEmailCommand({
      Content: {
        Simple: {
          Body: {
            Html: { Charset: CHARSET, Data: html },
            Text: { Charset: CHARSET, Data: text },
          },
          Subject: { Charset: CHARSET, Data: subject },
        },
      },
      Destination: { ToAddresses: [recipient] },
      FromEmailAddress: `tvseri.es <${sender ?? 'no-reply'}@${Resource.EmailSender.sender}>`,
    }),
  );
};

/**
 * Sends a message as it is (`Raw` content): a forward whose MIME we keep
 * (support mail, `apps/api/src/lib/supportMail.ts`). Its From must be ours.
 */
export const sendRawEmail = async ({
  raw,
  recipient,
}: Readonly<{ raw: string; recipient: string }>) => {
  await client.send(
    new SendEmailCommand({
      Content: { Raw: { Data: new TextEncoder().encode(raw) } },
      Destination: { ToAddresses: [recipient] },
    }),
  );
};
