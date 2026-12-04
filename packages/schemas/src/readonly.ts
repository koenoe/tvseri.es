import * as v from 'valibot';

/**
 * Response schemas build the `Readonly<>` types the API and the web have
 * always used: an object or array schema whose output is readonly. Only the
 * type changes; parsing is the plain `object`/`array`/`record`.
 */
export const readonlyObject = <const TEntries extends v.ObjectEntries>(
  entries: TEntries,
) => v.pipe(v.object(entries), v.readonly());

export const readonlyArray = <const TItem extends v.GenericSchema>(
  item: TItem,
) => v.pipe(v.array(item), v.readonly());

export const readonlyRecord = <
  const TKey extends v.GenericSchema<string, string | number | symbol>,
  const TValue extends v.GenericSchema,
>(
  key: TKey,
  value: TValue,
) => v.pipe(v.record(key, value), v.readonly());
