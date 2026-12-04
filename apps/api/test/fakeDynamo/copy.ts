/**
 * A deep copy of an unmarshalled item made in the caller's realm. Tests run
 * in a vm pool, where `structuredClone` is Node's own and hands back Node's
 * Set, which `instanceof Set` (here and in the SDK's marshall) misses.
 */
export const copy = <T>(value: T): T => {
  // Most values are scalars: answer them before any `instanceof`. Every
  // read of a test's table copies each item it hands out, so this is the
  // double's hot path (a 500-entry table dumped after every step)
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(copy) as T;
  }
  if (value instanceof Set) {
    return new Set([...value].map(copy)) as T;
  }
  // Not `.slice()`: on a Buffer that is a view of the same memory
  if (value instanceof Uint8Array) {
    return new Uint8Array(value) as T;
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    out[key] = copy((value as Record<string, unknown>)[key]);
  }
  return out as T;
};
