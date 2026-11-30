import { vi } from 'vitest';

import { db } from './db';

type Sent = Readonly<{
  constructor: Readonly<{ name: string }>;
  input?: Readonly<{
    /** A batch names its tables here, not in TableName */
    RequestItems?: Readonly<Record<string, unknown>>;
    TableName?: string;
  }>;
}>;

/**
 * Every Cache-table read fails (throttled, a network blip), single and
 * batch; the rest works. Restore the returned spy when done.
 */
export const failCacheReads = () => {
  const send = db.send.bind(db);
  return vi.spyOn(db, 'send').mockImplementation(async (command) => {
    const sent = command as unknown as Sent;
    const { input } = sent;
    const name = sent.constructor.name;
    const cache = input?.TableName === 'Cache' || !!input?.RequestItems?.Cache;
    if (
      cache &&
      (name === 'GetItemCommand' || name === 'BatchGetItemCommand')
    ) {
      throw Object.assign(new Error('throttled'), {
        name: 'ThrottlingException',
      });
    }
    return send(command);
  });
};
