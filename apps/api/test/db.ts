import { FakeDynamo } from './fakeDynamo';
import { TABLES } from './tables';

/** The in-memory DynamoDB behind `@/lib/db/client` in every test */
export const db = new FakeDynamo(TABLES);

/** What `sendEmail` was asked to send (`setup.ts`) */
export const sentEmails: Array<
  Readonly<{ html: string; recipient: string; subject: string; text: string }>
> = [];

export const sqsMessages: Array<
  Readonly<{ queueUrl: string; body: unknown; delaySeconds?: number }>
> = [];
