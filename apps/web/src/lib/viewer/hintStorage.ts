import * as v from 'valibot';

/**
 * The browser's own hints (`localStorage`): small JSON entries, `{ …body, u,
 * v }`, the body with the display username it belongs to (`u`, '' for a
 * visitor; left out for a hint that belongs to the browser, not a viewer)
 * and its version (`v`), so a new shape or another viewer never reads an old
 * one. Cosmetic only, like the display cookie: storage is the user's to
 * change, so every body is checked against its schema. Every access can
 * throw (private mode, blocked storage): then there is no hint, and nothing
 * throws. The pre-paint script keeps its own copy of the read
 * (`applyHtmlHints`): it is embedded as source and can't import this.
 */

/** A hint's storage key and its version */
export type HintKey = readonly [key: string, version: number];

const StoredSchema = v.looseObject({
  u: v.optional(v.string()),
  v: v.number(),
});

/**
 * The stored body for `owner` at this version, checked by `schema`; null
 * for none, another owner's, another version's, or one off its schema.
 * Without `owner`, the hint belongs to the browser and no owner is checked.
 */
export function readHint<S extends v.GenericSchema>(
  storage: Pick<Storage, 'getItem'> | null,
  [key, version]: HintKey,
  schema: S,
  owner?: string,
): v.InferOutput<S> | null {
  try {
    const raw = storage?.getItem(key);
    const stored = v.safeParse(StoredSchema, raw ? JSON.parse(raw) : null);
    if (
      !stored.success ||
      stored.output.v !== version ||
      (owner !== undefined && stored.output.u !== owner)
    ) {
      return null;
    }
    const body = v.safeParse(schema, stored.output);
    return body.success ? body.output : null;
  } catch {
    // broken JSON, or storage that throws: no hint
    return null;
  }
}

/** Stores `body` for `owner` (none: the browser's) at this version */
export function writeHint(
  storage: Pick<Storage, 'setItem'> | null,
  [key, version]: HintKey,
  body: Readonly<Record<string, unknown>>,
  owner?: string,
): void {
  const hint =
    owner === undefined
      ? { ...body, v: version }
      : { ...body, u: owner, v: version };
  try {
    storage?.setItem(key, JSON.stringify(hint));
  } catch {
    // full or blocked storage: no hint
  }
}

export function removeHint(
  storage: Pick<Storage, 'removeItem'> | null,
  [key]: HintKey,
): void {
  try {
    storage?.removeItem(key);
  } catch {
    // blocked storage: there is no hint to remove
  }
}
