import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { type HintKey, readHint, removeHint, writeHint } from './hintStorage';

const KEY: HintKey = ['tvseries:test-hint', 2];
const Body = v.object({ ids: v.array(v.number()) });

/** An in-memory `localStorage` */
const memoryStorage = (entries: Record<string, string> = {}) => {
  const map = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
};

const stored = (value: unknown) =>
  memoryStorage({ [KEY[0]]: JSON.stringify(value) });

/** Storage that throws on every access (private mode, blocked storage) */
const blocked = {
  getItem: () => {
    throw new Error('blocked');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
};

describe('writeHint', () => {
  it('stores the body with its version and owner, in that order', () => {
    const storage = memoryStorage();
    writeHint(storage, KEY, { ids: [1, 2] }, 'kit');
    expect(storage.getItem(KEY[0])).toBe('{"ids":[1,2],"u":"kit","v":2}');
  });

  it('stores a visitor as the empty owner', () => {
    const storage = memoryStorage();
    writeHint(storage, KEY, { ids: [3] }, '');
    expect(storage.getItem(KEY[0])).toBe('{"ids":[3],"u":"","v":2}');
  });

  it('stores no owner for a hint that belongs to the browser', () => {
    const storage = memoryStorage();
    writeHint(storage, KEY, { mode: 'mark' });
    expect(storage.getItem(KEY[0])).toBe('{"mode":"mark","v":2}');
  });

  it('does nothing without storage, or where it throws', () => {
    expect(() => writeHint(null, KEY, { ids: [] }, 'kit')).not.toThrow();
    expect(() => writeHint(blocked, KEY, { ids: [] }, 'kit')).not.toThrow();
  });
});

describe('readHint', () => {
  it('is the body this owner stored, at this version', () => {
    const storage = memoryStorage();
    writeHint(storage, KEY, { ids: [4, 5] }, 'kit');
    expect(readHint(storage, KEY, Body, 'kit')).toEqual({ ids: [4, 5] });
  });

  it('is null for another owner, another version, a body off its schema, broken JSON or none', () => {
    const hint = { ids: [1], u: 'kit', v: 2 };
    expect(readHint(stored(hint), KEY, Body, 'rae')).toBeNull();
    expect(readHint(stored(hint), KEY, Body, '')).toBeNull();
    expect(readHint(stored({ ...hint, v: 1 }), KEY, Body, 'kit')).toBeNull();
    expect(
      readHint(stored({ ...hint, ids: 'nope' }), KEY, Body, 'kit'),
    ).toBeNull();
    expect(readHint(stored([1]), KEY, Body, 'kit')).toBeNull();
    expect(readHint(stored(null), KEY, Body, 'kit')).toBeNull();
    expect(
      readHint(memoryStorage({ [KEY[0]]: '{nope' }), KEY, Body, 'kit'),
    ).toBeNull();
    expect(readHint(memoryStorage(), KEY, Body, 'kit')).toBeNull();
  });

  it('checks no owner for a hint that belongs to the browser', () => {
    expect(readHint(stored({ ids: [7], v: 2 }), KEY, Body)).toEqual({
      ids: [7],
    });
  });

  it('is null without storage, or where it throws', () => {
    expect(readHint(null, KEY, Body, 'kit')).toBeNull();
    expect(readHint(blocked, KEY, Body, 'kit')).toBeNull();
  });
});

describe('removeHint', () => {
  it('drops the hint, and never throws', () => {
    const storage = stored({ ids: [1], u: 'kit', v: 2 });
    removeHint(storage, KEY);
    expect(storage.getItem(KEY[0])).toBeNull();
    expect(() => removeHint(null, KEY)).not.toThrow();
    expect(() => removeHint(blocked, KEY)).not.toThrow();
  });
});
