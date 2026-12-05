import { vi } from 'vitest';

import { db } from './db';

/**
 * Counts `fn`'s DynamoDB round trips: the longest chain of commands each sent
 * only after an earlier one answered, so a waterfall of reads that could run
 * together shows up as extra rounds. Every answer is held back one macrotask,
 * so commands sent together are all in flight before the first answers.
 */
export const measureRounds = async <T>(
  fn: () => T | Promise<T>,
): Promise<Readonly<{ result: T; rounds: number }>> => {
  const send = db.send.bind(db);
  /** The deepest round that has answered so far */
  let answered = 0;
  let rounds = 0;
  const spy = vi
    .spyOn(db, 'send')
    .mockImplementation(async (command: Parameters<typeof db.send>[0]) => {
      const round = answered + 1;
      rounds = Math.max(rounds, round);
      try {
        return await send(command);
      } finally {
        await new Promise((resolve) => setTimeout(resolve, 0));
        answered = Math.max(answered, round);
      }
    });
  try {
    const result = await fn();
    return { result, rounds };
  } finally {
    spy.mockRestore();
  }
};
