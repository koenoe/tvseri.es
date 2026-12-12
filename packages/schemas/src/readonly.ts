import * as v from 'valibot';

/**
 * Response schemas whose output is the `Readonly<>` types the API and the web
 * use. Only the type changes; parsing is the plain `object`/`array`/`record`.
 */
export const readonlyObject = <const TEntries extends v.ObjectEntries>(
  entries: TEntries,
): v.SchemaWithPipe<
  readonly [
    v.ObjectSchema<TEntries, undefined>,
    v.ReadonlyAction<v.InferOutput<v.ObjectSchema<TEntries, undefined>>>,
  ]
> => v.pipe(v.object(entries), v.readonly());

export const readonlyArray = <const TItem extends v.GenericSchema>(
  item: TItem,
): v.SchemaWithPipe<
  readonly [
    v.ArraySchema<TItem, undefined>,
    v.ReadonlyAction<v.InferOutput<v.ArraySchema<TItem, undefined>>>,
  ]
> => v.pipe(v.array(item), v.readonly());

export const readonlyRecord = <
  const TKey extends v.GenericSchema<string, string | number | symbol>,
  const TValue extends v.GenericSchema,
>(
  key: TKey,
  value: TValue,
): v.SchemaWithPipe<
  readonly [
    v.RecordSchema<TKey, TValue, undefined>,
    v.ReadonlyAction<v.InferOutput<v.RecordSchema<TKey, TValue, undefined>>>,
  ]
> => v.pipe(v.record(key, value), v.readonly());
