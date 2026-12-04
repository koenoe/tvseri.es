import {
  type AttributeValue,
  ScanCommand,
  TransactWriteItemsCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { caughtUpState, createLimiter, isOver } from '@tvseri.es/utils';
import { Resource } from 'sst';

import { peekSeriesFacts } from '@/lib/seriesFacts';
import client from '../client';
import { transactIf } from '../conditional';
import { queryAll } from '../query';
import { getListPlacements, unchangedSince } from '.';
import {
  listIndexPk,
  listItemPrefix,
  listItemSk,
  parseListItemSk,
  userPk,
} from './keys';

/**
 * Forward, a Finished item: `up-to-date` moves (the series still runs),
 * `finished` stays (it is over), `unknown` stays (no stored facts: the
 * nightly job still moves it when an episode airs), `placed` stays (already
 * in Up to date). Reverse, an Up to date item: `finished` moves back, `drop`
 * deletes it (the series is in Finished or In progress again since).
 */
type Decision = 'up-to-date' | 'finished' | 'unknown' | 'placed' | 'drop';

type StoredItem = Readonly<Record<string, unknown>> &
  Readonly<{ pk: string; sk: string; createdAt?: number; title?: string }>;

export type PlacementRow = Readonly<{
  userId: string;
  seriesId: number;
  title: string;
  /** The item's date (its last regular watch), kept by the move; null on a legacy row */
  createdAt: number | null;
  /** TMDB's status as stored, null when no facts are */
  status: string | null;
  nextAirDate: string | null;
  decision: Decision;
}>;

type MemberSummary = Readonly<{
  userId: string;
  total: number;
  counts: Readonly<Partial<Record<Decision, number>>>;
}>;

export type PlacementPlan = Readonly<{
  reverse: boolean;
  rows: ReadonlyArray<PlacementRow>;
  members: ReadonlyArray<MemberSummary>;
}>;

type Plan = PlacementPlan &
  Readonly<{
    /** The stored items the rows read, by `userId#seriesId`, moved whole */
    items: ReadonlyMap<string, StoredItem>;
  }>;

const listsOf = (reverse: boolean) =>
  reverse
    ? ({ from: 'UP_TO_DATE', to: 'WATCHED' } as const)
    : ({ from: 'WATCHED', to: 'UP_TO_DATE' } as const);

const keyOf = (userId: string, seriesId: number) => `${userId}#${seriesId}`;

/** Every member's items of one list: a Scan, an admin read run once */
const scanList = async (listId: string) => {
  const items: StoredItem[] = [];
  let start: Record<string, AttributeValue> | undefined;
  do {
    const page = await client.send(
      new ScanCommand({
        ExclusiveStartKey: start,
        ExpressionAttributeValues: marshall({
          ':prefix': listItemPrefix(listId),
        }),
        FilterExpression: 'begins_with(sk, :prefix)',
        TableName: Resource.Lists.name,
      }),
    );
    for (const item of page.Items ?? []) {
      items.push(unmarshall(item) as StoredItem);
    }
    start = page.LastEvaluatedKey;
  } while (start);
  return items;
};

/** One member's items of one list */
const queryList = (userId: string, listId: string) =>
  queryAll<StoredItem>({
    ExpressionAttributeValues: marshall({
      ':pk': userPk(userId),
      ':prefix': listItemPrefix(listId),
    }),
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    TableName: Resource.Lists.name,
  });

const byMember = (items: ReadonlyArray<StoredItem>) => {
  const members = new Map<string, StoredItem[]>();
  for (const item of items) {
    const userId = item.pk.replace(/^USER#/, '');
    members.set(userId, [...(members.get(userId) ?? []), item]);
  }
  return [...members].sort(([a], [b]) => a.localeCompare(b));
};

/** Most recently placed first; a legacy row without a date last */
const byDate = (a: StoredItem, b: StoredItem) =>
  (b.createdAt ?? 0) - (a.createdAt ?? 0);

const MEMBER_CONCURRENCY = 5;

/**
 * Decides every item of the list the run moves from, per member: forward
 * by the stored facts (`peekSeriesFacts`, never TMDB in bulk) through the
 * one caught-up rule (`caughtUpState`); reverse by the member's lists now.
 * Reads only.
 */
export const planPlacement = async ({
  reverse,
  userId,
}: Readonly<{ reverse: boolean; userId?: string }>): Promise<Plan> => {
  const { from } = listsOf(reverse);
  const found = userId ? await queryList(userId, from) : await scanList(from);
  const limit = createLimiter(MEMBER_CONCURRENCY);
  const members = await Promise.all(
    byMember(found).map(([member, memberItems]) =>
      limit(async () => {
        const items = [...memberItems].sort(byDate).flatMap((item) => {
          const parsed = parseListItemSk(item.sk);
          return parsed ? [{ id: parsed.id, item }] : [];
        });
        const [facts, placements] = await Promise.all([
          peekSeriesFacts(items.map(({ id }) => id)),
          getListPlacements(member),
        ]);
        const decide = (id: number): Decision => {
          if (reverse) {
            return placements.WATCHED.has(id) || placements.IN_PROGRESS.has(id)
              ? 'drop'
              : 'finished';
          }
          if (placements.UP_TO_DATE.has(id)) return 'placed';
          const showFacts = facts.get(id);
          return showFacts
            ? caughtUpState({ over: isOver(showFacts) })
            : 'unknown';
        };
        return items.map(({ id, item }) => {
          const showFacts = facts.get(id);
          return {
            item,
            row: {
              createdAt: item.createdAt ?? null,
              decision: decide(id),
              nextAirDate: showFacts?.nextEpisodeToAir?.airDate ?? null,
              seriesId: id,
              status: showFacts?.status ?? null,
              title: String(item.title ?? ''),
              userId: member,
            } satisfies PlacementRow,
          };
        });
      }),
    ),
  );
  const rows = members.flat();
  return {
    items: new Map(
      rows.map(({ item, row }) => [keyOf(row.userId, row.seriesId), item]),
    ),
    members: members.map((memberRows) => {
      const counts: Partial<Record<Decision, number>> = {};
      for (const { row } of memberRows) {
        counts[row.decision] = (counts[row.decision] ?? 0) + 1;
      }
      return {
        counts,
        total: memberRows.length,
        userId: memberRows[0]!.row.userId,
      };
    }),
    reverse,
    rows: rows.map(({ row }) => row),
  };
};

/** Whether the row's decision writes: a move, or a reverse's drop */
const writes = (row: PlacementRow, reverse: boolean) =>
  row.decision === 'drop' ||
  row.decision === (reverse ? 'finished' : 'up-to-date');

/**
 * Moves one item whole (every attribute kept: its date, title, poster, a
 * legacy row's `posterImage`), re-keyed to the other list and its indexes,
 * or (`drop`) deletes it. Conditional on the item still as planned and the
 * other list's item absent, so a mark meanwhile wins and a second run
 * writes nothing. False when refused.
 */
const writeRow = async (row: PlacementRow, item: StoredItem, plan: Plan) => {
  const { to } = listsOf(plan.reverse);
  const TableName = Resource.Lists.name;
  const read = { createdAt: item.createdAt };
  const remove = {
    Delete: {
      ...unchangedSince(read),
      Key: marshall({ pk: item.pk, sk: item.sk }),
      TableName,
    },
  };
  const put = {
    Put: {
      ...unchangedSince(null),
      Item: marshall({
        ...item,
        gsi1pk: listIndexPk(row.userId, to),
        gsi2pk: listIndexPk(row.userId, to),
        sk: listItemSk(to, row.seriesId),
      }),
      TableName,
    },
  };
  const refused = await transactIf(
    new TransactWriteItemsCommand({
      TransactItems: row.decision === 'drop' ? [remove] : [put, remove],
    }),
  );
  return refused === null;
};

/** Writes a plan's moves, members side by side and each one's in turn; answers how many were written */
export const applyPlacement = async (plan: Plan): Promise<number> => {
  const limit = createLimiter(MEMBER_CONCURRENCY);
  const byUser = new Map<string, PlacementRow[]>();
  for (const row of plan.rows) {
    if (writes(row, plan.reverse)) {
      byUser.set(row.userId, [...(byUser.get(row.userId) ?? []), row]);
    }
  }
  const written = await Promise.all(
    [...byUser.values()].map((rows) =>
      limit(async () => {
        let count = 0;
        for (const row of rows) {
          const item = plan.items.get(keyOf(row.userId, row.seriesId));
          if (item && (await writeRow(row, item, plan))) count += 1;
        }
        return count;
      }),
    ),
  );
  return written.reduce((sum, count) => sum + count, 0);
};

/**
 * The one-off move of caught-up series that still run from Finished
 * (`WATCHED`) to Up to date (`UP_TO_DATE`), and its reverse. Writes go
 * straight to the Lists table (no stream there), never through Watched, so
 * nothing else fires. `write: false` plans only; `userId` runs one member.
 */
export const migratePlacement = async ({
  reverse,
  userId,
  write,
}: Readonly<{
  reverse: boolean;
  userId?: string;
  write: boolean;
}>): Promise<Readonly<{ plan: PlacementPlan; written: number }>> => {
  const plan = await planPlacement({ reverse, ...(userId && { userId }) });
  const written = write ? await applyPlacement(plan) : 0;
  const { items: _, ...report } = plan;
  return { plan: report, written };
};
