import { describe, expect, it } from 'vitest';

import { claimChain, claimRow } from './claims';

const show = (id: number) => ({ id });
const byId = (item: Readonly<{ id: number }>) => [item.id];
const ids = (items: ReadonlyArray<Readonly<{ id: number }>>) =>
  items.map((item) => item.id);

describe('claimRow', () => {
  it('skips what a row above claimed and draws further down its own list to keep its count', () => {
    const { claimed, shown } = claimRow(
      new Set([2, 4]),
      [1, 2, 3, 4, 5, 6].map(show),
      { idsOf: byId, limit: 3 },
    );
    expect(ids(shown)).toEqual([1, 3, 5]);
    expect([...claimed].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('accepts a shorter row when its own list runs out', () => {
    const { shown } = claimRow(new Set([1]), [1, 2].map(show), {
      idsOf: byId,
      limit: 20,
    });
    expect(ids(shown)).toEqual([2]);
  });

  it('under its minimum shows nothing and claims nothing, so the rows below keep those shows', () => {
    const above = new Set([1]);
    const { claimed, shown } = claimRow(above, [1, 2, 3].map(show), {
      idsOf: byId,
      min: 3,
    });
    expect(shown).toEqual([]);
    expect(claimed).toBe(above);
  });

  it('skips a candidate when any show it puts on screen is claimed (a pair, a path)', () => {
    const pair = (left: number, right: number) => ({ left, right });
    const { claimed, shown } = claimRow(
      new Set([3]),
      [pair(1, 2), pair(3, 4), pair(5, 6)],
      { idsOf: (each) => [each.left, each.right] },
    );
    expect(shown).toEqual([pair(1, 2), pair(5, 6)]);
    expect(claimed.has(4)).toBe(false);
  });

  it('candidates within a row may share a show (paths through one bridge)', () => {
    const path = (bridge: number, end: number) => ({ bridge, end });
    const { shown } = claimRow(
      new Set(),
      [path(5, 6), path(5, 7), path(5, 6)],
      { idsOf: (each) => [each.bridge, each.end] },
    );
    expect(shown).toEqual([path(5, 6), path(5, 7)]);
  });

  it('never draws one show twice in a row', () => {
    expect(
      ids(claimRow(new Set(), [1, 1, 2].map(show), { idsOf: byId }).shown),
    ).toEqual([1, 2]);
  });

  it('an exempt row (Continue watching) keeps every show, and still claims them', () => {
    const { claimed, shown } = claimRow(new Set([1]), [1, 2].map(show), {
      exempt: true,
      idsOf: byId,
    });
    expect(ids(shown)).toEqual([1, 2]);
    expect(claimed.has(2)).toBe(true);
  });

  it('an anchor (the show a row starts from) is claimed but never skipped for', () => {
    const { claimed, shown } = claimRow(new Set([9]), [1, 2].map(show), {
      anchors: [9, 10],
      idsOf: byId,
    });
    expect(ids(shown)).toEqual([1, 2]);
    expect(claimed.has(10)).toBe(true);
  });

  it('leaves out what the viewer should not be offered, before counting', () => {
    const { shown } = claimRow(new Set(), [1, 2, 3, 4].map(show), {
      idsOf: byId,
      leaveOut: (id) => id === 2,
      limit: 2,
    });
    expect(ids(shown)).toEqual([1, 3]);
  });
});

describe('claimChain', () => {
  it('runs the rows in the order they are added, each against every row above it', async () => {
    const chain = claimChain();
    const first = chain.row(Promise.resolve([1, 2].map(show)), (items, c) =>
      claimRow(c, items, { idsOf: byId }),
    );
    const second = chain.row(Promise.resolve([2, 3].map(show)), (items, c) =>
      claimRow(c, items, { idsOf: byId }),
    );
    expect(ids(await first)).toEqual([1, 2]);
    expect(ids(await second)).toEqual([3]);
  });

  it('a row waits only for the rows above it', async () => {
    const chain = claimChain();
    const first = chain.row(Promise.resolve([show(1)]), (items, c) =>
      claimRow(c, items, { idsOf: byId }),
    );
    chain.row(new Promise<never>(() => {}), (items: [], c) =>
      claimRow(c, items, { idsOf: byId }),
    );
    expect(ids(await first)).toEqual([1]);
  });

  it('a row whose read failed rejects on its own and claims nothing for the rows below', async () => {
    const chain = claimChain();
    const failed = chain.row(
      Promise.reject<ReadonlyArray<{ id: number }>>(new Error('read failed')),
      (items, c) => claimRow(c, items, { idsOf: byId }),
    );
    const below = chain.row(Promise.resolve([show(1)]), (items, c) =>
      claimRow(c, items, { idsOf: byId }),
    );
    await expect(failed).rejects.toThrow('read failed');
    expect(ids(await below)).toEqual([1]);
  });
});
