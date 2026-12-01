import type { AttributeValue } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { vi } from 'vitest';

import { db } from './db';
import { itemBytes } from './readUnits';

/**
 * What `fn` writes to DynamoDB, priced as on-demand write request units:
 * a write is billed on the larger of the item before and after it, rounded
 * up to 1 KB (a delete on the item it removes, a failed condition as the
 * write it would have been); a transaction's every item twice, its
 * ConditionChecks included, as the item it checks. Per table.
 */

type Raw = Record<string, AttributeValue>;
type Input = Readonly<Record<string, unknown>>;

const units = (bytes: number) => Math.max(1, Math.ceil(bytes / 1024));

const sizeOf = (table: string, key: Raw) => {
  const item = db.table(table).get(unmarshall(key));
  return item ? itemBytes(marshall(item, { removeUndefinedValues: true })) : 0;
};

const keyOf = (table: string, input: Input) => {
  if (input.Key) {
    return input.Key as Raw;
  }
  const item = unmarshall(input.Item as Raw);
  return marshall(db.table(table).keyOf(item));
};

/** The table, key and kind of each item one command writes */
const writesOf = (name: string, input: Input) => {
  switch (name) {
    case 'PutItemCommand':
    case 'UpdateItemCommand':
    case 'DeleteItemCommand':
      return [
        {
          key: keyOf(String(input.TableName), input),
          table: String(input.TableName),
          weight: 1,
        },
      ];
    case 'BatchWriteItemCommand':
      return Object.entries(
        input.RequestItems as Record<string, Input[]>,
      ).flatMap(([table, requests]) =>
        requests.map((request) => ({
          key: request.PutRequest
            ? keyOf(table, request.PutRequest as Input)
            : ((request.DeleteRequest as Input).Key as Raw),
          table,
          weight: 1,
        })),
      );
    case 'TransactWriteItemsCommand':
      return (input.TransactItems as Input[]).map((item) => {
        const [operation] = Object.values(item) as Input[];
        const table = String(operation?.TableName);
        return { key: keyOf(table, operation ?? {}), table, weight: 2 };
      });
    default:
      return [];
  }
};

export type WriteReport = {
  /** Write request units per table */
  wru: Record<string, number>;
  totalWru: number;
};

/** Runs `fn` and prices every write command it sent */
export const measureWrites = async <T>(
  fn: () => T | Promise<T>,
): Promise<Readonly<{ result: T; report: WriteReport }>> => {
  const report: WriteReport = { totalWru: 0, wru: {} };
  const send = db.send.bind(db);
  const spy = vi
    .spyOn(db, 'send')
    .mockImplementation(async (command: Parameters<typeof db.send>[0]) => {
      const writes = writesOf(command.constructor.name, command.input as Input);
      const before = writes.map(({ key, table }) => sizeOf(table, key));
      try {
        return await send(command);
      } finally {
        writes.forEach(({ key, table, weight }, index) => {
          const bytes = Math.max(before[index] ?? 0, sizeOf(table, key));
          const wru = units(bytes) * weight;
          report.wru[table] = (report.wru[table] ?? 0) + wru;
          report.totalWru += wru;
        });
      }
    });
  try {
    return { report, result: await fn() };
  } finally {
    spy.mockRestore();
  }
};
