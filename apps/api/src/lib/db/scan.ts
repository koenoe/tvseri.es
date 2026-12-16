import { type AttributeValue, ScanCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';

import client from './client';

type Row = Record<string, unknown>;

/** A table's rows, a scan page at a time: for the one-off repairs only */
export async function* scanPages(
  table: string,
  filter?: Readonly<{ expression: string; values: Row }>,
): AsyncGenerator<Row[]> {
  let start: Record<string, AttributeValue> | undefined;
  do {
    const page = await client.send(
      new ScanCommand({
        ExclusiveStartKey: start,
        ...(filter && {
          ...(Object.keys(filter.values).length > 0 && {
            ExpressionAttributeValues: marshall(filter.values),
          }),
          FilterExpression: filter.expression,
        }),
        TableName: table,
      }),
    );
    yield (page.Items ?? []).map((item) => unmarshall(item));
    start = page.LastEvaluatedKey;
  } while (start);
}
