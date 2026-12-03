import {
  type AttributeValue,
  ConditionalCheckFailedException,
  ScanCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { episodeCode, type StoppedAt } from '@tvseri.es/schemas';
import { lastWatchOf } from '@tvseri.es/utils';
import { Resource } from 'sst';

import client from '../client';
import { parsePrefSk } from '../list/keys';
import { getSeriesWatchSummary } from '../watched';
import { prefsKey } from '.';

type Row = Readonly<{
  userId: string;
  seriesId: number;
  /** null: nothing regular watched, the row is only renamed */
  stoppedAt: StoppedAt | null;
}>;

type Report = Readonly<{ rows: ReadonlyArray<Row>; written: number }>;

/** Every prefs row still saying `'hide'`: a Scan, an admin read run once */
const readHides = async () => {
  const hides: Array<Readonly<{ pk: string; sk: string; pausedAt?: number }>> =
    [];
  let start: Record<string, AttributeValue> | undefined;
  do {
    const page = await client.send(
      new ScanCommand({
        ExclusiveStartKey: start,
        ExpressionAttributeValues: marshall({
          ':hide': 'hide',
          ':pref': 'PREF#',
        }),
        FilterExpression: 'begins_with(sk, :pref) AND paused = :hide',
        ProjectionExpression: 'pk, sk, pausedAt',
        TableName: Resource.Lists.name,
      }),
    );
    for (const item of page.Items ?? []) {
      hides.push(unmarshall(item) as (typeof hides)[number]);
    }
    start = page.LastEvaluatedKey;
  } while (start);
  return hides;
};

/** Renames one hide to a stop at its place; false when it changed meanwhile */
const writeStop = async ({ seriesId, stoppedAt, userId }: Row) => {
  try {
    await client.send(
      new UpdateItemCommand({
        // only a row that still says Hide: a member's stop or Watching
        // again since the plan wins, and a second run writes nothing
        ConditionExpression: 'paused = :hide',
        ExpressionAttributeValues: marshall({
          ':hide': 'hide',
          ':stop': 'stop',
          ...(stoppedAt && { ':stoppedAt': stoppedAt }),
        }),
        Key: marshall(prefsKey(userId, seriesId)),
        TableName: Resource.Lists.name,
        UpdateExpression: stoppedAt
          ? 'SET paused = :stop, stoppedAt = :stoppedAt'
          : 'SET paused = :stop',
      }),
    );
    return true;
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) {
      return false;
    }
    throw error;
  }
};

/**
 * The one-off migration of Hide into Stopped: every prefs row with
 * `paused: 'hide'` becomes `'stop'` with the place the code would derive
 * (`stoppedAtOf`): its last regular watch (`lastWatchOf`) and that watch's
 * date, or when it was hidden for an undated one. The code reads a hide as
 * a stop already; this makes the stored rows say so, so the legacy reads
 * can go. `write: false` plans only.
 */
export const backfillStopped = async ({
  write,
}: Readonly<{ write: boolean }>): Promise<Report> => {
  const rows: Row[] = [];
  for (const hide of await readHides()) {
    const seriesId = parsePrefSk(hide.sk);
    if (seriesId === null) continue;
    const userId = hide.pk.replace(/^USER#/, '');
    const summary = await getSeriesWatchSummary({
      tvSeriesId: seriesId,
      userId,
    });
    const last = lastWatchOf(summary.items);
    rows.push({
      seriesId,
      stoppedAt: last
        ? { at: last.watchedAt ?? hide.pausedAt ?? 0, code: episodeCode(last) }
        : null,
      userId,
    });
  }
  let written = 0;
  if (write) {
    for (const row of rows) {
      if (await writeStop(row)) written += 1;
    }
  }
  return { rows, written };
};
