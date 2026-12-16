import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { awsHttpOptions } from '@tvseri.es/constants';
import { sendRawEmail } from '@tvseri.es/utils/email';
import type { SESHandler } from 'aws-lambda';
import { Resource } from 'sst';

import { forwardedMessage, isJunk } from '@/lib/supportMail';

const s3 = new S3Client({ requestHandler: awsHttpOptions(5_000) });

/** Unset (`off`), mail still lands in the bucket and goes nowhere */
const OFF = 'off';

/**
 * Mail to support@: SES stores it in the bucket (`inbound/<messageId>`),
 * then calls this, which sends it on to the owner's inbox
 * (`SupportForwardTo`). Spam and viruses by SES's own verdicts are dropped.
 */
export const handler: SESHandler = async (event) => {
  const recipient = Resource.SupportForwardTo.value;
  for (const record of event.Records) {
    const { mail, receipt } = record.ses;
    if (isJunk(receipt) || recipient === OFF) {
      console.info(`[SUPPORT] kept, not forwarded | ${mail.messageId}`);
      continue;
    }
    const object = await s3.send(
      new GetObjectCommand({
        Bucket: Resource.SupportMail.name,
        Key: `inbound/${mail.messageId}`,
      }),
    );
    const raw = (await object.Body?.transformToString()) ?? '';
    await sendRawEmail({
      raw: forwardedMessage(raw, `support@${Resource.EmailSender.sender}`),
      recipient,
    });
    console.info(`[SUPPORT] forwarded | ${mail.messageId}`);
  }
};
