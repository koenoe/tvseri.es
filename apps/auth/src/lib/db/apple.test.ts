import {
  ConditionalCheckFailedException,
  GetItemCommand,
  PutItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { fakeKms } from '@tvseri.es/utils/fakeKms';
import { decryptSecret } from '@tvseri.es/utils/sealedSecret';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const send = vi.hoisted(() => vi.fn());
vi.mock('./client', () => ({ default: { send } }));

const { claimApple, findAppleClaim, keepAppleToken } = await import('./apple');

/** The Users table as a map, with PutItem's conditions as DynamoDB checks them */
function table() {
  const items = new Map<string, Record<string, unknown>>();
  send.mockImplementation(async (command: unknown) => {
    if (command instanceof GetItemCommand) {
      const { pk } = unmarshall(command.input.Key ?? {});
      const item = items.get(pk);
      return item ? { Item: marshall(item) } : {};
    }
    if (command instanceof PutItemCommand) {
      const item = unmarshall(command.input.Item ?? {});
      const held = items.get(item.pk);
      const { ':replacing': replacing } = unmarshall(
        command.input.ExpressionAttributeValues ?? {},
      );
      const condition = command.input.ConditionExpression;
      const allowed =
        !condition ||
        !held ||
        (condition.includes('userId = :replacing') &&
          held.userId === replacing);
      if (!allowed) {
        throw new ConditionalCheckFailedException({
          $metadata: {},
          message: 'The conditional request failed',
        });
      }
      items.set(item.pk, item);
      return {};
    }
    throw new Error('unexpected command');
  });
  return items;
}

beforeEach(() => {
  send.mockReset();
  fakeKms();
});

describe('claimApple', () => {
  it('claims a new Apple ID, and finds it', async () => {
    table();
    expect(await claimApple('s1', 'u1')).toBe(true);
    expect(await findAppleClaim('s1')).toBe('u1');
  });

  it('never takes an Apple ID another account claimed', async () => {
    table();
    await claimApple('s1', 'u1');
    expect(await claimApple('s1', 'u2')).toBe(false);
    expect(await findAppleClaim('s1')).toBe('u1');
  });

  it('takes over a claim that still names the gone user it replaces', async () => {
    table();
    await claimApple('s1', 'gone');
    expect(await claimApple('s1', 'u2', 'someone-else')).toBe(false);
    expect(await claimApple('s1', 'u2', 'gone')).toBe(true);
    expect(await findAppleClaim('s1')).toBe('u2');
  });
});

describe('keepAppleToken', () => {
  it('keeps the newest token per client, sealed under the user, in the item deletion reads', async () => {
    const items = table();
    const keep = (clientId: string, refreshToken: string) =>
      keepAppleToken({ clientId, refreshToken, sub: 's1', userId: 'u1' });

    await keep('es.tvseri.app', 'old');
    await keep('es.tvseri.web', 'web');
    await keep('es.tvseri.app', 'new');

    const item = items.get('APPLE_TOKENS#u1');
    expect(item?.sub).toBe('s1');
    const tokens = item?.tokens as Record<string, string>;
    expect(Object.keys(tokens).sort()).toEqual([
      'es.tvseri.app',
      'es.tvseri.web',
    ]);
    expect(tokens['es.tvseri.app']).not.toContain('new');
    expect(
      await decryptSecret('u1', 'apple', tokens['es.tvseri.app'] ?? ''),
    ).toBe('new');
    await expect(
      decryptSecret('u2', 'apple', tokens['es.tvseri.app'] ?? ''),
    ).rejects.toThrow();
  });
});
