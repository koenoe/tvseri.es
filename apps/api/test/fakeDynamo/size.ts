import type { Item } from './expressions';

/** DynamoDB's largest item */
export const MAX_ITEM_BYTES = 400 * 1024;
/** A Query or Scan reads at most this much per page, before any filter */
export const MAX_PAGE_BYTES = 1024 * 1024;

const utf8 = (text: string) => Buffer.byteLength(text, 'utf8');

/** A value's size as DynamoDB counts it (close enough to catch the limits) */
const valueSize = (value: unknown): number => {
  if (typeof value === 'string') {
    return utf8(value);
  }
  if (typeof value === 'number' || typeof value === 'bigint') {
    const digits = String(value)
      .replace(/[-.]|e.*$/gi, '')
      .replace(/^0+/, '');
    return Math.ceil(digits.length / 2) + 1;
  }
  if (value === null || typeof value === 'boolean' || value === undefined) {
    return 1;
  }
  if (value instanceof Uint8Array) {
    return value.byteLength;
  }
  if (value instanceof Set) {
    return [...value].reduce((sum: number, entry) => sum + valueSize(entry), 0);
  }
  if (Array.isArray(value)) {
    return value.reduce((sum: number, entry) => sum + 1 + valueSize(entry), 3);
  }
  return (
    3 +
    Object.entries(value as Record<string, unknown>).reduce(
      (sum, [name, entry]) => sum + 1 + utf8(name) + valueSize(entry),
      0,
    )
  );
};

/** An item's size: its attribute names and values */
export const itemSize = (item: Item): number =>
  Object.entries(item).reduce(
    (sum, [name, value]) => sum + utf8(name) + valueSize(value),
    0,
  );
