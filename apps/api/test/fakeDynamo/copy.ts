/**
 * A deep copy of an unmarshalled item made in the caller's realm. Tests run
 * in a vm pool, where `structuredClone` is Node's own and hands back Node's
 * Set, which `instanceof Set` (here and in the SDK's marshall) misses.
 */
export const copy = <T>(value: T): T => {
  if (value instanceof Set) {
    return new Set([...value].map(copy)) as T;
  }
  if (Array.isArray(value)) {
    return value.map(copy) as T;
  }
  // Not `.slice()`: on a Buffer that is a view of the same memory
  if (value instanceof Uint8Array) {
    return new Uint8Array(value) as T;
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, copy(entry)]),
    ) as T;
  }
  return value;
};
